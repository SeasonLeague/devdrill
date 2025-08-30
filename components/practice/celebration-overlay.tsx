"use client"

import { useEffect, useState } from "react"
import { Trophy, Star, Sparkles } from "lucide-react"

interface CelebrationOverlayProps {
  show: boolean
  onHide: () => void
  points: number
}

export default function CelebrationOverlay({ show, onHide, points }: CelebrationOverlayProps) {
  const [isVisible, setIsVisible] = useState(false)

  useEffect(() => {
    if (show) {
      setIsVisible(true)
      // Auto hide after 4 seconds
      const timer = setTimeout(() => {
        setIsVisible(false)
        setTimeout(onHide, 500) // Wait for fade out animation
      }, 4000)

      return () => clearTimeout(timer)
    }
  }, [show, onHide])

  if (!show && !isVisible) return null

  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center transition-all duration-500 ${
        isVisible ? "opacity-100" : "opacity-0"
      }`}
      style={{
        background: "rgba(0, 0, 0, 0.8)",
        backdropFilter: "blur(8px)",
      }}
    >
      {/* Balloons */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        {[...Array(12)].map((_, i) => (
          <div
            key={i}
            className={`absolute animate-bounce balloon-${i}`}
            style={{
              left: `${Math.random() * 100}%`,
              animationDelay: `${Math.random() * 2}s`,
              animationDuration: `${2 + Math.random() * 2}s`,
            }}
          >
            <div
              className={`w-8 h-10 rounded-full ${
                i % 4 === 0
                  ? "bg-red-500"
                  : i % 4 === 1
                    ? "bg-blue-500"
                    : i % 4 === 2
                      ? "bg-green-500"
                      : "bg-yellow-500"
              } shadow-lg`}
            />
            <div className="w-0.5 h-8 bg-gray-400 mx-auto"></div>
          </div>
        ))}
      </div>

      {/* Confetti */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        {[...Array(50)].map((_, i) => (
          <div
            key={i}
            className={`absolute w-2 h-2 confetti-${i}`}
            style={{
              left: `${Math.random() * 100}%`,
              top: `-10px`,
              backgroundColor: ["#ff6b6b", "#4ecdc4", "#45b7d1", "#96ceb4", "#ffeaa7", "#dda0dd", "#98d8c8"][i % 7],
              animation: `confetti-fall ${2 + Math.random() * 3}s linear ${Math.random() * 2}s infinite`,
            }}
          />
        ))}
      </div>

      {/* Main celebration content */}
      <div
        className={`text-center transform transition-all duration-700 ${
          isVisible ? "scale-100 translate-y-0" : "scale-75 translate-y-8"
        }`}
      >
        <div className="relative">
          {/* Sparkles around trophy */}
          <div className="absolute -top-4 -left-4 animate-ping">
            <Sparkles className="h-6 w-6 text-yellow-400" />
          </div>
          <div className="absolute -top-2 -right-6 animate-ping" style={{ animationDelay: "0.5s" }}>
            <Star className="h-4 w-4 text-blue-400" />
          </div>
          <div className="absolute -bottom-2 -left-6 animate-ping" style={{ animationDelay: "1s" }}>
            <Star className="h-5 w-5 text-green-400" />
          </div>
          <div className="absolute -bottom-4 -right-4 animate-ping" style={{ animationDelay: "1.5s" }}>
            <Sparkles className="h-4 w-4 text-purple-400" />
          </div>

          {/* Main trophy */}
          <div className="w-24 h-24 bg-gradient-to-br from-yellow-400 to-yellow-600 rounded-full flex items-center justify-center mx-auto mb-6 animate-bounce shadow-2xl">
            <Trophy className="h-12 w-12 text-yellow-900" />
          </div>
        </div>

        <h1 className="text-4xl sm:text-6xl font-bold text-white mb-4 animate-pulse">🎉 Congratulations! 🎉</h1>

        <div className="bg-gradient-to-r from-blue-600 to-purple-600 rounded-full px-8 py-4 mb-6 shadow-xl">
          <p className="text-2xl sm:text-3xl font-bold text-white">+{points} Points Earned!</p>
        </div>

        <p className="text-xl text-slate-300 mb-8 max-w-md mx-auto">
          Amazing work! You've successfully completed the challenge. Keep up the great momentum!
        </p>

        <div className="flex justify-center space-x-4">
          <div className="animate-bounce" style={{ animationDelay: "0.1s" }}>
            <div className="w-3 h-3 bg-red-500 rounded-full"></div>
          </div>
          <div className="animate-bounce" style={{ animationDelay: "0.2s" }}>
            <div className="w-3 h-3 bg-blue-500 rounded-full"></div>
          </div>
          <div className="animate-bounce" style={{ animationDelay: "0.3s" }}>
            <div className="w-3 h-3 bg-green-500 rounded-full"></div>
          </div>
          <div className="animate-bounce" style={{ animationDelay: "0.4s" }}>
            <div className="w-3 h-3 bg-yellow-500 rounded-full"></div>
          </div>
          <div className="animate-bounce" style={{ animationDelay: "0.5s" }}>
            <div className="w-3 h-3 bg-purple-500 rounded-full"></div>
          </div>
        </div>
      </div>

      <style jsx>{`
        @keyframes confetti-fall {
          0% {
            transform: translateY(-10px) rotate(0deg);
            opacity: 1;
          }
          100% {
            transform: translateY(100vh) rotate(360deg);
            opacity: 0;
          }
        }

        .balloon-0 { animation-delay: 0s; }
        .balloon-1 { animation-delay: 0.2s; }
        .balloon-2 { animation-delay: 0.4s; }
        .balloon-3 { animation-delay: 0.6s; }
        .balloon-4 { animation-delay: 0.8s; }
        .balloon-5 { animation-delay: 1s; }
        .balloon-6 { animation-delay: 1.2s; }
        .balloon-7 { animation-delay: 1.4s; }
        .balloon-8 { animation-delay: 1.6s; }
        .balloon-9 { animation-delay: 1.8s; }
        .balloon-10 { animation-delay: 2s; }
        .balloon-11 { animation-delay: 2.2s; }
      `}</style>
    </div>
  )
}
