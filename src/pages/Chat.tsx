import { useState, useRef, useEffect } from "react"
import { useMutation } from "@tanstack/react-query"
import { citizenApi } from "@/api/citizen"
import { useAuthStore } from "@/store/authStore"
import { useToast } from "@/hooks/useToast"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Bot, User, Send, Languages, Sparkles, AlertTriangle, Check, RefreshCw } from "lucide-react"

interface ChatMessage {
  id: string
  sender: "user" | "ai"
  text: string
  language: string
  timestamp: Date
}

export function ChatPage() {
  const toast = useToast()
  const user = useAuthStore((s) => s.user)
  const [chatLanguage, setChatLanguage] = useState("en")
  const [inputMessage, setInputMessage] = useState("")
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: "init",
      sender: "ai",
      text: "Hello! I am the Disaster-Shield Citizen Intelligence Agent. How can I assist you with disaster risks, reports, translations, or shelters today?",
      language: "en",
      timestamp: new Date(Date.now() - 60000),
    }
  ])

  const messageEndRef = useRef<HTMLDivElement>(null)

  // Scroll to bottom
  const scrollToBottom = () => {
    messageEndRef.current?.scrollIntoView({ behavior: "smooth" })
  }

  useEffect(() => {
    scrollToBottom()
  }, [messages])

  // Chat Mutation
  const chatMutation = useMutation({
    mutationFn: (payload: { query: string; language: string; user_id?: string }) =>
      citizenApi.chat(payload),
    onSuccess: (data) => {
      setMessages((prev) => [
        ...prev,
        {
          id: `ai-${Date.now()}`,
          sender: "ai",
          text: data.response ?? data.message ?? "I have processed your request.",
          language: chatLanguage,
          timestamp: new Date(),
        }
      ])
    },
    onError: (err: any) => {
      // Simulation fallback responses
      const queryLower = inputMessage.toLowerCase()
      let reply = "I am processing your query. Please note that the backend connection is currently simulated."

      if (queryLower.includes("colombo")) {
        reply = "Currently, Colombo has low to medium risk (approx 35%). Flood prevention embankments along Kelani river are holding securely. Recommended shelters remain available."
      } else if (queryLower.includes("galle") || queryLower.includes("shelter")) {
        reply = "There are 3 shelters open in Galle district. Galle General Ground Hall is currently at 65% capacity. Water and first-aid kits are fully stocked."
      } else if (queryLower.includes("alert")) {
        reply = "Twilio Broadcast gateway status: OK. You can trigger emergency notifications to citizens directly from the Alerts tab."
      } else if (queryLower.includes("sinhal") || chatLanguage === "si") {
        reply = "ආයුබෝවන්! මම ඔබට උදව් කරන්නේ කෙසේද? (Hello! How can I help you? Simulated Sinhala support)."
      } else if (queryLower.includes("tamil") || chatLanguage === "ta") {
        reply = "வணக்கம்! நான் உங்களுக்கு எவ்வாறு உதவ முடியும்? (Hello! How can I help you? Simulated Tamil support)."
      }

      setTimeout(() => {
        setMessages((prev) => [
          ...prev,
          {
            id: `ai-${Date.now()}`,
            sender: "ai",
            text: `[AI Agent Simulation] ${reply}`,
            language: chatLanguage,
            timestamp: new Date(),
          }
        ])
      }, 700)
    }
  })

  const handleSend = (e?: React.FormEvent) => {
    if (e) e.preventDefault()
    if (!inputMessage.trim()) return

    const userMsg: ChatMessage = {
      id: `usr-${Date.now()}`,
      sender: "user",
      text: inputMessage,
      language: chatLanguage,
      timestamp: new Date(),
    }

    setMessages((prev) => [...prev, userMsg])
    const queryToSend = inputMessage
    setInputMessage("")

    chatMutation.mutate({
      query: queryToSend,
      language: chatLanguage,
      user_id: user?.id,
    })
  }

  const handleQuickAction = (actionText: string) => {
    setInputMessage(actionText)
    // Small timeout to allow input state to register, then trigger send
    setTimeout(() => {
      const userMsg: ChatMessage = {
        id: `usr-${Date.now()}`,
        sender: "user",
        text: actionText,
        language: chatLanguage,
        timestamp: new Date(),
      }
      setMessages((prev) => [...prev, userMsg])
      chatMutation.mutate({
        query: actionText,
        language: chatLanguage,
        user_id: user?.id,
      })
      setInputMessage("")
    }, 100)
  }

  const quickActions = [
    { label: "Analyze Colombo Risk", text: "What is the active flood risk level in Colombo?" },
    { label: "Find Galle Shelters", text: "Where are the open evacuation shelters in Galle?" },
    { label: "Check SMS Alerts", text: "Is the Twilio emergency broadcast system online?" },
  ]

  return (
    <div className="flex flex-col h-[calc(100vh-140px)] gap-4">
      {/* Top Header Card */}
      <Card className="shrink-0">
        <CardHeader className="py-4 flex flex-row items-center justify-between flex-wrap gap-4">
          <div className="space-y-1">
            <CardTitle className="text-lg flex items-center gap-2">
              <Bot className="h-5 w-5 text-primary" />
              AI Incident Intelligence Copilot
            </CardTitle>
            <CardDescription>
              Direct chat interface powered by the Citizen Intelligence Agent to query safety reports.
            </CardDescription>
          </div>
          <div className="flex items-center gap-2">
            <Label htmlFor="lang-select" className="text-xs font-medium flex items-center gap-1">
              <Languages className="h-3.5 w-3.5" /> Language:
            </Label>
            <Select value={chatLanguage} onValueChange={setChatLanguage}>
              <SelectTrigger id="lang-select" className="w-32 h-8 text-xs">
                <SelectValue placeholder="Select Language" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="en">English</SelectItem>
                <SelectItem value="si">Sinhala</SelectItem>
                <SelectItem value="ta">Tamil</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardHeader>
      </Card>

      {/* Message stream panel */}
      <Card className="flex-1 flex flex-col overflow-hidden min-h-0">
        <CardContent className="flex-1 overflow-y-auto p-4 space-y-4">
          {messages.map((msg) => {
            const isAI = msg.sender === "ai"
            return (
              <div
                key={msg.id}
                className={`flex gap-3 max-w-[85%] ${isAI ? "mr-auto" : "ml-auto flex-row-reverse"}`}
              >
                <Avatar className="h-8 w-8 shrink-0">
                  {isAI ? (
                    <>
                      <AvatarImage src="" />
                      <AvatarFallback className="bg-primary text-primary-foreground">
                        <Bot className="h-4 w-4" />
                      </AvatarFallback>
                    </>
                  ) : (
                    <>
                      <AvatarImage src={user?.avatar} />
                      <AvatarFallback className="bg-secondary text-secondary-foreground font-semibold text-xs">
                        {user?.name?.slice(0, 2).toUpperCase() ?? "OP"}
                      </AvatarFallback>
                    </>
                  )}
                </Avatar>

                <div className="space-y-1">
                  <div
                    className={`rounded-2xl px-4 py-2.5 text-sm ${
                      isAI
                        ? "bg-accent text-accent-foreground rounded-tl-none border font-sans"
                        : "bg-primary text-primary-foreground rounded-tr-none font-sans"
                    }`}
                  >
                    {msg.text}
                  </div>
                  <span className="text-[10px] text-muted-foreground block text-right px-1">
                    {msg.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
              </div>
            )
          })}
          {chatMutation.isPending && (
            <div className="flex gap-3 max-w-[80%] mr-auto items-center">
              <Avatar className="h-8 w-8 shrink-0">
                <AvatarFallback className="bg-primary text-primary-foreground">
                  <Bot className="h-4 w-4" />
                </AvatarFallback>
              </Avatar>
              <div className="bg-accent text-accent-foreground border rounded-2xl rounded-tl-none px-4 py-2.5 text-sm flex items-center gap-2">
                <RefreshCw className="h-3.5 w-3.5 animate-spin text-primary" />
                <span>Agent is analyzing...</span>
              </div>
            </div>
          )}
          <div ref={messageEndRef} />
        </CardContent>

        {/* Footer controls & text area */}
        <CardFooter className="border-t p-3 bg-muted/20 shrink-0">
          <form onSubmit={handleSend} className="w-full space-y-3">
            {/* Quick action buttons */}
            <div className="flex flex-wrap gap-2">
              {quickActions.map((act, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => handleQuickAction(act.text)}
                  className="text-xs bg-card border rounded-full px-3 py-1 hover:bg-primary/5 hover:text-primary transition-colors flex items-center gap-1 font-medium text-muted-foreground shadow-sm"
                >
                  <Sparkles className="h-3 w-3 text-yellow-500" />
                  {act.label}
                </button>
              ))}
            </div>

            <div className="flex gap-2">
              <Input
                placeholder={
                  chatLanguage === "si"
                    ? "පණිවිඩයක් ලියන්න..."
                    : chatLanguage === "ta"
                      ? "ஒரு செய்தியை எழுதுங்கள்..."
                      : "Type your query about disaster status or reports..."
                }
                value={inputMessage}
                onChange={(e) => setInputMessage(e.target.value)}
                disabled={chatMutation.isPending}
                className="flex-1"
              />
              <Button type="submit" disabled={chatMutation.isPending || !inputMessage.trim()} size="icon">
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
