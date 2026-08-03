import { useState, useRef, useEffect, useCallback } from "react"
import { useMutation } from "@tanstack/react-query"
import { citizenApi } from "@/api/citizen"
import { useAuthStore } from "@/store/authStore"
import { useToast } from "@/hooks/useToast"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import {
  Bot,
  Send,
  Languages,
  Sparkles,
  RefreshCw,
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  Loader2,
  ShieldAlert,
  CircleDot,
} from "lucide-react"
import { cn } from "@/lib/utils"

interface ChatMessage {
  id: string
  sender: "user" | "ai"
  text: string
  language: string
  timestamp: Date
  translationFailed?: boolean
}

declare global {
  interface Window {
    SpeechRecognition: any
    webkitSpeechRecognition: any
  }
}

const SPEECH_LANG_MAP: Record<string, string> = {
  en: "en-US",
  si: "si-LK",
  ta: "ta-IN",
}

const LANG_LABELS: Record<string, string> = {
  en: "English",
  si: "Sinhala",
  ta: "Tamil",
}

function detectLanguage(text: string): "en" | "si" | "ta" {
  const sinhalaRange = /[\u0D80-\u0DFF]/
  const tamilRange = /[\u0B80-\u0BFF]/
  if (sinhalaRange.test(text)) return "si"
  if (tamilRange.test(text)) return "ta"
  return "en"
}

const MYMEMORY_MAX_CHARS = 450
const LENGTH_ERROR_PATTERN = /QUERY LENGTH LIMIT EXCEEDED/i

function splitIntoChunks(text: string, maxLen: number): string[] {
  if (text.length <= maxLen) return [text]

  const chunks: string[] = []
  const sentences = text.split(/(?<=[.!?])\s+/)
  let current = ""

  const pushCurrent = () => {
    if (current.trim()) chunks.push(current.trim())
    current = ""
  }

  for (const sentence of sentences) {
    if (sentence.length > maxLen) {
      const words = sentence.split(" ")
      let wordChunk = ""
      for (const word of words) {
        const candidate = (wordChunk + " " + word).trim()
        if (candidate.length > maxLen) {
          if (wordChunk) {
            const combined = (current + " " + wordChunk).trim()
            if (combined.length > maxLen) {
              pushCurrent()
              current = wordChunk
            } else {
              current = combined
            }
          }
          pushCurrent()
          wordChunk = word
        } else {
          wordChunk = candidate
        }
      }
      if (wordChunk) {
        const combined = (current + " " + wordChunk).trim()
        if (combined.length > maxLen) {
          pushCurrent()
          current = wordChunk
        } else {
          current = combined
        }
      }
      continue
    }

    const candidate = (current + " " + sentence).trim()
    if (candidate.length > maxLen) {
      pushCurrent()
      current = sentence
    } else {
      current = candidate
    }
  }

  pushCurrent()
  return chunks
}

async function translateChunk(
  chunk: string,
  targetLang: "si" | "ta"
): Promise<{ text: string; failed: boolean }> {
  try {
    const langpair = `en|${targetLang}`
    const res = await fetch(
      `https://api.mymemory.translated.net/get?q=${encodeURIComponent(chunk)}&langpair=${langpair}`
    )
    if (!res.ok) throw new Error("Translation request failed")

    const data = await res.json()
    const translated = data?.responseData?.translatedText

    if (!translated || typeof translated !== "string" || LENGTH_ERROR_PATTERN.test(translated)) {
      throw new Error("Invalid or errored translation response")
    }

    return { text: translated, failed: false }
  } catch {
    return { text: chunk, failed: true }
  }
}

async function translateText(
  text: string,
  targetLang: "en" | "si" | "ta"
): Promise<{ text: string; failed: boolean }> {
  if (targetLang === "en" || !text.trim()) {
    return { text, failed: false }
  }

  const chunks = splitIntoChunks(text, MYMEMORY_MAX_CHARS)
  const results: string[] = []
  let anyFailed = false

  for (const chunk of chunks) {
    const { text: translatedChunk, failed } = await translateChunk(chunk, targetLang)
    results.push(translatedChunk)
    if (failed) anyFailed = true
  }

  return { text: results.join(" "), failed: anyFailed }
}

function parseInline(text: string, keyPrefix: string) {
  const nodes: React.ReactNode[] = []
  const regex = /(\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*)/g
  let lastIndex = 0
  let match: RegExpExecArray | null
  let i = 0

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index))
    }
    const token = match[0]
    if (token.startsWith("**")) {
      nodes.push(<strong key={`${keyPrefix}-b-${i++}`}>{token.slice(2, -2)}</strong>)
    } else if (token.startsWith("`")) {
      nodes.push(
        <code
          key={`${keyPrefix}-c-${i++}`}
          className="rounded bg-black/10 dark:bg-white/10 px-1 py-0.5 font-mono text-[0.85em]"
        >
          {token.slice(1, -1)}
        </code>
      )
    } else {
      nodes.push(<em key={`${keyPrefix}-i-${i++}`}>{token.slice(1, -1)}</em>)
    }
    lastIndex = regex.lastIndex
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex))
  }
  return nodes
}

function FormattedMessage({ text }: { text: string }) {
  const lines = text.split("\n")
  const blocks: React.ReactNode[] = []
  let listBuffer: { ordered: boolean; items: string[] } | null = null

  const flushList = (key: string) => {
    if (!listBuffer) return
    const ListTag = listBuffer.ordered ? "ol" : "ul"
    blocks.push(
      <ListTag
        key={key}
        className={cn("my-1.5 ml-4 space-y-1", listBuffer.ordered ? "list-decimal" : "list-disc")}
      >
        {listBuffer.items.map((item, idx) => (
          <li key={idx}>{parseInline(item, `${key}-li-${idx}`)}</li>
        ))}
      </ListTag>
    )
    listBuffer = null
  }

  lines.forEach((line, idx) => {
    const bulletMatch = line.match(/^\s*[-*]\s+(.*)/)
    const numberedMatch = line.match(/^\s*\d+\.\s+(.*)/)

    if (bulletMatch) {
      if (!listBuffer || listBuffer.ordered) {
        flushList(`list-${idx}`)
        listBuffer = { ordered: false, items: [] }
      }
      listBuffer.items.push(bulletMatch[1])
      return
    }
    if (numberedMatch) {
      if (!listBuffer || !listBuffer.ordered) {
        flushList(`list-${idx}`)
        listBuffer = { ordered: true, items: [] }
      }
      listBuffer.items.push(numberedMatch[1])
      return
    }

    flushList(`list-${idx}`)
    if (line.trim() === "") {
      blocks.push(<div key={`sp-${idx}`} className="h-1.5" />)
    } else {
      blocks.push(
        <p key={`p-${idx}`} className="leading-relaxed">
          {parseInline(line, `p-${idx}`)}
        </p>
      )
    }
  })

  flushList("list-end")
  return <div className="space-y-0.5">{blocks}</div>
}

export function ChatPage() {
  const toast = useToast()
  const user = useAuthStore((s) => s.user)
  const [chatLanguage, setChatLanguage] = useState<"en" | "si" | "ta">("en")
  const [inputMessage, setInputMessage] = useState("")
  const [isTranslating, setIsTranslating] = useState(false)
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: "init",
      sender: "ai",
      text: "Hello! I am the Disaster-Shield Citizen Intelligence Agent. How can I assist you with disaster risks, reports, translations, or shelters today?",
      language: "en",
      timestamp: new Date(Date.now() - 60000),
    },
  ])

  const [isListening, setIsListening] = useState(false)
  const [voiceOutputEnabled, setVoiceOutputEnabled] = useState(false)
  const [speakingId, setSpeakingId] = useState<string | null>(null)
  const [speechSupported, setSpeechSupported] = useState(false)
  const recognitionRef = useRef<any>(null)
  const messageEndRef = useRef<HTMLDivElement>(null)
  const audioRef = useRef<HTMLAudioElement | null>(null)

  const scrollToBottom = () => {
    messageEndRef.current?.scrollIntoView({ behavior: "smooth" })
  }

  useEffect(() => {
    scrollToBottom()
  }, [messages])

  useEffect(() => {
    const SpeechRecognitionCtor =
      typeof window !== "undefined" &&
      (window.SpeechRecognition || window.webkitSpeechRecognition)

    if (!SpeechRecognitionCtor) {
      setSpeechSupported(false)
      return
    }
    setSpeechSupported(true)

    const recognition = new SpeechRecognitionCtor()
    recognition.continuous = false
    recognition.interimResults = false
    recognition.maxAlternatives = 1

    recognition.onresult = (event: any) => {
      const transcript = event.results[0][0].transcript
      setInputMessage((prev) => (prev ? `${prev} ${transcript}` : transcript))
    }

    recognition.onerror = (event: any) => {
      setIsListening(false)
      if (event.error !== "no-speech" && event.error !== "aborted") {
        toast.error("Voice Input Error", "Could not capture audio. Please try again.")
      }
    }

    recognition.onend = () => {
      setIsListening(false)
    }

    recognitionRef.current = recognition

    return () => {
      recognition.onresult = null
      recognition.onerror = null
      recognition.onend = null
      try {
        recognition.stop()
      } catch {}
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (recognitionRef.current) {
      recognitionRef.current.lang = SPEECH_LANG_MAP[chatLanguage] || "en-US"
    }
  }, [chatLanguage])

  const toggleListening = () => {
    if (!recognitionRef.current) return
    if (isListening) {
      recognitionRef.current.stop()
      setIsListening(false)
    } else {
      try {
        recognitionRef.current.start()
        setIsListening(true)
      } catch {}
    }
  }

  const speakText = useCallback(
    async (text: string, id: string, language: string) => {
      try {
        if (audioRef.current) {
          audioRef.current.pause()
          audioRef.current = null
        }

        setSpeakingId(id)

        const cleanedText = text
          .replace(/^\[Simulated\]\s*/i, "")
          .replace(/[*`_#]/g, "")
          .trim()

        const res = await fetch("/api/citizen/tts", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            text: cleanedText,
            language,
          }),
        })

        if (!res.ok) {
          throw new Error("TTS request failed")
        }

        const blob = await res.blob()
        const url = URL.createObjectURL(blob)
        const audio = new Audio(url)
        audioRef.current = audio

        audio.onended = () => {
          setSpeakingId(null)
          URL.revokeObjectURL(url)
          audioRef.current = null
        }

        audio.onerror = () => {
          setSpeakingId(null)
          URL.revokeObjectURL(url)
          audioRef.current = null
        }

        await audio.play()
      } catch (err) {
        console.error("TTS playback failed:", err)
        setSpeakingId(null)
      }
    },
    []
  )

  const stopSpeaking = () => {
    if (audioRef.current) {
      audioRef.current.pause()
      audioRef.current.currentTime = 0
      audioRef.current = null
    }
    setSpeakingId(null)
  }

  useEffect(() => {
    if (!voiceOutputEnabled) return
    const lastMsg = messages[messages.length - 1]
    if (lastMsg && lastMsg.sender === "ai" && lastMsg.id !== "init") {
      speakText(lastMsg.text, lastMsg.id, lastMsg.language)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [messages, voiceOutputEnabled])

  const chatMutation = useMutation({
    mutationFn: (payload: { query: string; language: string; user_id?: string }) =>
      citizenApi.chat(payload),
    onSuccess: async (data, variables) => {
      const targetLang = (variables.language as "en" | "si" | "ta") || "en"
      const rawText: string = data.response ?? data.message ?? "I have processed your request."

      setIsTranslating(true)
      const { text: finalText, failed } = await translateText(rawText, targetLang)
      setIsTranslating(false)

      setMessages((prev) => [
        ...prev,
        {
          id: `ai-${Date.now()}`,
          sender: "ai",
          text: finalText,
          language: targetLang,
          timestamp: new Date(),
          translationFailed: failed,
        },
      ])
    },
    onError: async (_err: any, variables) => {
      const targetLang = (variables?.language as "en" | "si" | "ta") || "en"
      const queryLower = (variables?.query || "").toLowerCase()

      let englishReply =
        "I am processing your query. Please note that the backend connection is currently simulated."

      if (queryLower.includes("colombo")) {
        englishReply =
          "Currently, Colombo has low to medium risk (approx 35%). Flood prevention embankments along the Kelani river are holding securely. Recommended shelters remain available."
      } else if (queryLower.includes("galle") || queryLower.includes("shelter")) {
        englishReply =
          "There are 3 shelters open in Galle district. Galle General Ground Hall is currently at 65% capacity. Water and first-aid kits are fully stocked."
      } else if (queryLower.includes("alert")) {
        englishReply =
          "Twilio Broadcast gateway status: OK. You can trigger emergency notifications to citizens directly from the Alerts tab."
      }

      setIsTranslating(true)
      const { text: finalText, failed } = await translateText(englishReply, targetLang)
      setIsTranslating(false)

      setMessages((prev) => [
        ...prev,
        {
          id: `ai-${Date.now()}`,
          sender: "ai",
          text: `[Simulated] ${finalText}`,
          language: targetLang,
          timestamp: new Date(),
          translationFailed: failed,
        },
      ])
    },
  })

  const sendQuery = (queryText: string) => {
    const detectedLang = detectLanguage(queryText)
    if (detectedLang !== chatLanguage) {
      setChatLanguage(detectedLang)
    }

    const userMsg: ChatMessage = {
      id: `usr-${Date.now()}`,
      sender: "user",
      text: queryText,
      language: detectedLang,
      timestamp: new Date(),
    }
    setMessages((prev) => [...prev, userMsg])

    chatMutation.mutate({
      query: queryText,
      language: detectedLang,
      user_id: user?.id,
    })
  }

  const handleSend = (e?: React.FormEvent) => {
    if (e) e.preventDefault()
    if (!inputMessage.trim()) return
    const queryToSend = inputMessage
    setInputMessage("")
    sendQuery(queryToSend)
  }

  const handleQuickAction = (actionText: string) => {
    sendQuery(actionText)
  }

  const quickActions = [
    { label: "Colombo Risk", text: "What is the active flood risk level in Colombo?" },
    { label: "Galle Shelters", text: "Where are the open evacuation shelters in Galle?" },
    { label: "SMS Alerts", text: "Is the Twilio emergency broadcast system online?" },
  ]

  const isBusy = chatMutation.isPending || isTranslating

  return (
    <div className="flex flex-col h-[calc(100vh-140px)] gap-4">
      <Card className="shrink-0 border-border/60 shadow-sm">
        <CardHeader className="py-4 flex flex-row items-center justify-between flex-wrap gap-4">
          <div className="flex items-center gap-3">
            <div className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm">
              <Bot className="h-5 w-5" />
              <span className="absolute -bottom-0.5 -right-0.5 flex h-3.5 w-3.5 items-center justify-center rounded-full border-2 border-background bg-emerald-500">
                <CircleDot className="h-2 w-2 text-white" />
              </span>
            </div>
            <div className="space-y-0.5">
              <CardTitle className="text-lg leading-tight">AI Incident Intelligence Copilot</CardTitle>
              <CardDescription className="text-xs">
                Speak or type in English, Sinhala, or Tamil — replies are auto-translated to match.
              </CardDescription>
            </div>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            <Button
              type="button"
              variant={voiceOutputEnabled ? "default" : "outline"}
              size="sm"
              className="h-8 text-xs font-medium"
              onClick={() => {
                if (voiceOutputEnabled) stopSpeaking()
                setVoiceOutputEnabled((v) => !v)
              }}
            >
              {voiceOutputEnabled ? (
                <Volume2 className="h-3.5 w-3.5 mr-1.5" />
              ) : (
                <VolumeX className="h-3.5 w-3.5 mr-1.5" />
              )}
              Voice Replies
            </Button>

            <Separator orientation="vertical" className="h-6 hidden sm:block" />

            <div className="flex items-center gap-2">
              <Label htmlFor="lang-select" className="text-xs font-medium text-muted-foreground flex items-center gap-1">
                <Languages className="h-3.5 w-3.5" />
              </Label>
              <Select value={chatLanguage} onValueChange={(v) => setChatLanguage(v as "en" | "si" | "ta")}>
                <SelectTrigger id="lang-select" className="w-[104px] h-8 text-xs">
                  <SelectValue placeholder="Language" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="en">English</SelectItem>
                  <SelectItem value="si">Sinhala</SelectItem>
                  <SelectItem value="ta">Tamil</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardHeader>
      </Card>

      <Card className="flex-1 flex flex-col overflow-hidden min-h-0 border-border/60 shadow-sm">
        <CardContent className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5 bg-gradient-to-b from-muted/20 to-transparent">
          {messages.map((msg) => {
            const isAI = msg.sender === "ai"
            const isSpeaking = speakingId === msg.id
            return (
              <div
                key={msg.id}
                className={cn(
                  "flex gap-3 max-w-[88%] sm:max-w-[75%]",
                  isAI ? "mr-auto" : "ml-auto flex-row-reverse"
                )}
              >
                <Avatar className="h-8 w-8 shrink-0 mt-0.5 ring-2 ring-background shadow-sm">
                  {isAI ? (
                    <AvatarFallback className="bg-primary text-primary-foreground">
                      <Bot className="h-4 w-4" />
                    </AvatarFallback>
                  ) : (
                    <>
                      <AvatarImage src={user?.avatar} />
                      <AvatarFallback className="bg-secondary text-secondary-foreground font-semibold text-xs">
                        {user?.name?.slice(0, 2).toUpperCase() ?? "OP"}
                      </AvatarFallback>
                    </>
                  )}
                </Avatar>

                <div className="space-y-1.5 min-w-0">
                  <div
                    className={cn(
                      "rounded-2xl px-4 py-3 text-sm shadow-sm",
                      isAI
                        ? "bg-card text-card-foreground rounded-tl-sm border"
                        : "bg-primary text-primary-foreground rounded-tr-sm"
                    )}
                  >
                    <FormattedMessage text={msg.text} />
                  </div>
                  <div
                    className={cn(
                      "flex items-center gap-2 px-1 flex-wrap text-[11px] text-muted-foreground",
                      !isAI && "justify-end"
                    )}
                  >
                    <span>{msg.timestamp.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span>
                    <Badge variant="outline" className="h-4 px-1.5 text-[10px] font-normal">
                      {LANG_LABELS[msg.language] || msg.language}
                    </Badge>
                    {msg.translationFailed && (
                      <span className="flex items-center gap-1 text-orange-500">
                        <ShieldAlert className="h-3 w-3" />
                        translation unavailable
                      </span>
                    )}
                    {isAI && msg.id !== "init" && (
                      <button
                        type="button"
                        onClick={() => (isSpeaking ? stopSpeaking() : speakText(msg.text, msg.id, msg.language))}
                        className="text-muted-foreground hover:text-primary transition-colors"
                        aria-label={isSpeaking ? "Stop speaking" : "Read aloud"}
                      >
                        {isSpeaking ? <VolumeX className="h-3 w-3" /> : <Volume2 className="h-3 w-3" />}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )
          })}

          {isBusy && (
            <div className="flex gap-3 max-w-[75%] mr-auto items-center">
              <Avatar className="h-8 w-8 shrink-0 ring-2 ring-background shadow-sm">
                <AvatarFallback className="bg-primary text-primary-foreground">
                  <Bot className="h-4 w-4" />
                </AvatarFallback>
              </Avatar>
              <div className="bg-card border rounded-2xl rounded-tl-sm px-4 py-3 text-sm flex items-center gap-2 shadow-sm">
                {chatMutation.isPending ? (
                  <>
                    <RefreshCw className="h-3.5 w-3.5 animate-spin text-primary" />
                    <span className="text-muted-foreground">Agent is analyzing...</span>
                  </>
                ) : (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />
                    <span className="text-muted-foreground">Translating reply...</span>
                  </>
                )}
              </div>
            </div>
          )}
          <div ref={messageEndRef} />
        </CardContent>

        <CardFooter className="border-t p-3 sm:p-4 bg-muted/10 shrink-0">
          <form onSubmit={handleSend} className="w-full space-y-3">
            <div className="flex flex-wrap gap-1.5">
              {quickActions.map((act, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => handleQuickAction(act.text)}
                  disabled={isBusy}
                  className="text-xs bg-card border rounded-full px-3 py-1.5 hover:bg-primary/5 hover:text-primary hover:border-primary/30 transition-colors flex items-center gap-1.5 font-medium text-muted-foreground shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <Sparkles className="h-3 w-3 text-yellow-500" />
                  {act.label}
                </button>
              ))}
            </div>

            <div className="flex gap-2">
              <div className="relative flex-1">
                <Input
                  placeholder={
                    isListening
                      ? "Listening..."
                      : "Type or speak in English, Sinhala, or Tamil..."
                  }
                  value={inputMessage}
                  onChange={(e) => setInputMessage(e.target.value)}
                  disabled={isBusy}
                  className={cn(
                    "h-10 pr-3 transition-shadow",
                    isListening && "ring-2 ring-destructive/40 border-destructive/40"
                  )}
                />
              </div>

              {speechSupported && (
                <Button
                  type="button"
                  variant={isListening ? "destructive" : "outline"}
                  size="icon"
                  onClick={toggleListening}
                  disabled={isBusy}
                  aria-label={isListening ? "Stop recording" : "Start voice input"}
                  className={cn("h-10 w-10 shrink-0", isListening && "animate-pulse")}
                >
                  {isListening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                </Button>
              )}

              <Button
                type="submit"
                disabled={isBusy || !inputMessage.trim()}
                size="icon"
                className="h-10 w-10 shrink-0"
              >
                <Send className="h-4 w-4" />
              </Button>
            </div>
          </form>
        </CardFooter>
      </Card>
    </div>
  )
}

export default ChatPage