// src/components/dashboard/QuickActions.tsx

import { Link } from "react-router-dom"
import { Map, Bell, Route, Bot, FileText, Package } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"

const actions = [
  { label: "View Risk Map", href: "/risk-map", icon: Map, variant: "default" as const },
  { label: "Send Alert", href: "/alerts", icon: Bell, variant: "outline" as const },
  { label: "Plan Evacuation", href: "/evacuation", icon: Route, variant: "outline" as const },
  { label: "AI Assistant", href: "/chat", icon: Bot, variant: "outline" as const },
  { label: "Submit Report", href: "/reports", icon: FileText, variant: "outline" as const },
  { label: "Allocate Resources", href: "/resources", icon: Package, variant: "outline" as const },
]

export function QuickActions() {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Quick Actions</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {actions.map((action) => (
            <Button
              key={action.href}
              variant={action.variant}
              className="h-auto flex-col gap-2 py-4"
              
            >
              <Link to={action.href}>
                <action.icon className="size-5" />
                <span className="text-xs">{action.label}</span>
              </Link>
            </Button>
          ))}
        </div>
      </CardContent>
    </Card>
  )
}