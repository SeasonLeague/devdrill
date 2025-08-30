"use client"

import type React from "react"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Textarea } from "@/components/ui/textarea"
import { useToast } from "@/hooks/use-toast"
import { Loader2, Send, Lightbulb, Code, BookOpen } from "lucide-react"

interface Task {
  id: string
  title: string
  description: string
  requirements: string[]
  functionName?: string
}

interface AIHelpDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  task: Task
  userCode: string
}

export default function AIHelpDialog({ open, onOpenChange, task, userCode }: AIHelpDialogProps) {
  const [question, setQuestion] = useState("")
  const [aiResponse, setAiResponse] = useState("")
  const [isLoading, setIsLoading] = useState(false)
  const { toast } = useToast()

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!question.trim()) return

    setIsLoading(true)
    try {
      const response = await fetch("/api/ai-help", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          task: {
            ...task,
            functionName: task.functionName,
          },
          userCode,
          question,
        }),
      })

      if (response.ok) {
        const data = await response.json()
        setAiResponse(data.help)
      } else {
        toast({
          title: "Error",
          description: "Failed to get AI help. Please try again.",
          variant: "destructive",
        })
      }
    } catch (error) {
      toast({
        title: "Error",
        description: "Something went wrong. Please try again.",
        variant: "destructive",
      })
    } finally {
      setIsLoading(false)
    }
  }

  const handleClose = () => {
    setQuestion("")
    setAiResponse("")
    onOpenChange(false)
  }

  const formatAIResponse = (text: string) => {
    // Split by double newlines to create paragraphs
    const paragraphs = text.split("\n\n").filter((p) => p.trim())

    return paragraphs.map((paragraph, index) => {
      const trimmed = paragraph.trim()

      // Check if it's a numbered list item
      if (/^\d+\./.test(trimmed)) {
        return (
          <div
            key={index}
            className="flex items-start space-x-3 mb-3 p-3 bg-blue-500/10 rounded-lg border border-blue-500/20"
          >
            <div className="w-6 h-6 bg-blue-500 text-white rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0 mt-0.5">
              {trimmed.match(/^(\d+)\./)?.[1]}
            </div>
            <p className="text-slate-200 text-sm leading-relaxed">{trimmed.replace(/^\d+\.\s*/, "")}</p>
          </div>
        )
      }

      // Check if it's a bullet point
      if (/^[-•*]/.test(trimmed)) {
        return (
          <div key={index} className="flex items-start space-x-3 mb-2 p-2 bg-slate-700/30 rounded">
            <Lightbulb className="h-4 w-4 text-yellow-400 flex-shrink-0 mt-0.5" />
            <p className="text-slate-200 text-sm">{trimmed.replace(/^[-•*]\s*/, "")}</p>
          </div>
        )
      }

      // Check if it looks like a heading (all caps or starts with specific words)
      if (/^[A-Z\s]+:$/.test(trimmed) || /^(Remember|Important|Note|Tip|Hint):/i.test(trimmed)) {
        return (
          <div key={index} className="mb-3">
            <h4 className="text-blue-300 font-semibold text-sm flex items-center mb-2">
              <BookOpen className="h-4 w-4 mr-2" />
              {trimmed}
            </h4>
          </div>
        )
      }

      // Regular paragraph
      return (
        <p
          key={index}
          className="text-slate-200 text-sm leading-relaxed mb-3 p-3 bg-slate-800/50 rounded-lg border border-slate-700"
        >
          {trimmed}
        </p>
      )
    })
  }

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-2xl bg-slate-800 border-slate-700 max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-white flex items-center">
            <div className="w-8 h-8 bg-gradient-to-r from-purple-500 to-blue-500 rounded-lg flex items-center justify-center mr-3">
              🤖
            </div>
            AI Programming Tutor
          </DialogTitle>
          <DialogDescription className="text-slate-300">
            Ask for help with your current challenge. I'll explain concepts clearly and guide you in the right
            direction.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="text-sm font-medium text-slate-300 mb-2 block">What would you like help with?</label>
              <Textarea
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder="For example: 'How do I iterate through an array?' or 'I'm stuck on the logic for this problem' or 'What does this error mean?'"
                className="min-h-[100px] bg-slate-700 border-slate-600 text-white placeholder-slate-400 focus:border-blue-500 focus:ring-blue-500"
              />
            </div>
            <Button
              type="submit"
              disabled={isLoading || !question.trim()}
              className="w-full bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white font-medium"
            >
              {isLoading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Getting help...
                </>
              ) : (
                <>
                  <Send className="mr-2 h-4 w-4" />
                  Ask AI Tutor
                </>
              )}
            </Button>
          </form>

          {aiResponse && (
            <div className="bg-slate-900/50 rounded-lg p-4 border border-slate-700">
              <div className="flex items-center mb-4">
                <div className="w-6 h-6 bg-gradient-to-r from-green-500 to-blue-500 rounded-full flex items-center justify-center mr-3">
                  <Code className="h-3 w-3 text-white" />
                </div>
                <h4 className="font-semibold text-white">AI Tutor Response:</h4>
              </div>
              <div className="space-y-2">{formatAIResponse(aiResponse)}</div>
            </div>
          )}

          {!aiResponse && !isLoading && (
            <div className="text-center py-8 text-slate-400">
              <div className="w-16 h-16 bg-slate-700 rounded-full flex items-center justify-center mx-auto mb-4">
                🤖
              </div>
              <h3 className="text-lg font-medium text-slate-300 mb-2">Ready to Help!</h3>
              <p className="text-sm text-slate-400">
                Ask me anything about programming concepts, debugging, or problem-solving strategies.
              </p>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
