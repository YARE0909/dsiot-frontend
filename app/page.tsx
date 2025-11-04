"use client";

import { useEffect, useRef, useState } from "react";
import { Camera, CheckCircle2, UserCheck, Loader2 } from "lucide-react";
import toast, { Toaster } from "react-hot-toast";

export default function Home() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [ws, setWs] = useState<WebSocket | null>(null);
  const [annotatedSrc, setAnnotatedSrc] = useState<string>();
  const [recognizedNames, setRecognizedNames] = useState<string[]>([]);
  const [markedNames, setMarkedNames] = useState<string[]>([]);
  const [connecting, setConnecting] = useState(true);

  useEffect(() => {
    async function initCamera() {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: true,
        });
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
      } catch (err) {
        toast.error("Unable to access camera");
        console.error(err);
      }
    }

    initCamera();

    const socket = new WebSocket("ws://localhost:8000/ws/recognize");
    socket.onopen = () => setConnecting(false);
    socket.onmessage = (event) => {
      if (event.data.startsWith("data:image")) {
        setAnnotatedSrc(event.data);
      } else if (event.data.startsWith("NAMES::")) {
        const namesStr = event.data.replace("NAMES::", "");
        const names = namesStr
          ? namesStr.split(",").filter((n: string) => n !== "Unknown")
          : [];
        setRecognizedNames(names);
      }
    };
    socket.onerror = () => toast.error("WebSocket connection failed");
    socket.onclose = () =>
      toast("Disconnected from recognition server", { icon: "⚠️" });

    setWs(socket);

    return () => {
      socket.close();
      if (videoRef.current?.srcObject) {
        const tracks = (videoRef.current.srcObject as MediaStream).getTracks();
        tracks.forEach((t) => t.stop());
      }
    };
  }, []);

  useEffect(() => {
    if (!ws) return;
    let sending = false;
    const interval = setInterval(() => {
      if (
        !videoRef.current ||
        videoRef.current.readyState !== 4 ||
        sending ||
        !canvasRef.current
      )
        return;

      const ctx = canvasRef.current.getContext("2d");
      if (!ctx) return;

      canvasRef.current.width = videoRef.current.videoWidth;
      canvasRef.current.height = videoRef.current.videoHeight;
      ctx.drawImage(
        videoRef.current,
        0,
        0,
        canvasRef.current.width,
        canvasRef.current.height
      );

      const imageData = canvasRef.current.toDataURL("image/jpeg");
      if (ws.readyState === WebSocket.OPEN) {
        sending = true;
        ws.send(imageData);
        sending = false;
      }
    }, 200);

    return () => clearInterval(interval);
  }, [ws]);

  async function markAttendance() {
    if (recognizedNames.length === 0) return;
    try {
      const res = await fetch("http://localhost:8000/mark_attendance", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          // Add CORS headers if needed by backend
        },
        body: JSON.stringify(recognizedNames),
      });
      const data = await res.json();
      if (res.ok) {
        toast.success(data.message || "Attendance marked!");
        if (data.names) {
          setMarkedNames((prev) => [...new Set([...prev, ...data.names])]);
        }
      } else {
        toast.error(data.message || "Failed to mark attendance");
      }
    } catch {
      toast.error("Network error while marking attendance");
    }
  }

  return (
    <div className="relative flex flex-col items-center justify-center min-h-screen bg-gray-950 overflow-hidden">
      <Toaster
        position="top-center"
        toastOptions={{
          style: {
            background: "#1f2937",
            color: "#e5e7eb",
            borderRadius: "10px",
            border: "1px solid #374151",
            boxShadow: "0 4px 20px rgba(0,0,0,0.5)",
            padding: "10px 14px",
            fontSize: "0.9rem",
          },
        }}
      />

      <video ref={videoRef} className="hidden" />
      <canvas ref={canvasRef} className="hidden" />

      <div className="relative w-full h-full flex justify-center items-center">
        {annotatedSrc ? (
          <img
            src={annotatedSrc}
            alt="Face Recognition Feed"
            className="w-full h-auto max-h-screen object-contain rounded-lg shadow-2xl transition-all aspect-video sm:aspect-auto"
          />
        ) : (
          <div className="flex flex-col items-center text-gray-300">
            {connecting ? (
              <>
                <Loader2 className="animate-spin w-8 h-8 mb-2" />
                <p>Connecting to camera & server...</p>
              </>
            ) : (
              <p>No video feed available</p>
            )}
          </div>
        )}
      </div>

      <div className="absolute bottom-24 sm:bottom-28 md:bottom-6 bg-black/50 backdrop-blur-md px-4 py-2 rounded-lg text-white flex flex-col items-center shadow-lg transition-all landscape:bottom-4 landscape:right-1/2 landscape:translate-x-1/2">
        <div className="flex items-center gap-2 mb-1">
          <Camera className="w-4 h-4 text-blue-400" />
          <h2 className="text-xs sm:text-sm font-semibold tracking-wide uppercase">
            Recognized
          </h2>
        </div>
        <p className="text-sm sm:text-lg font-medium text-blue-300 text-center">
          {recognizedNames.length > 0
            ? recognizedNames.join(", ")
            : "No faces detected"}
        </p>
      </div>

      <button
        onClick={markAttendance}
        disabled={recognizedNames.length === 0}
        className={`fixed bottom-4 sm:bottom-6 left-1/2 -translate-x-1/2 flex items-center gap-2 px-5 sm:px-6 py-2 sm:py-3 rounded-full font-semibold transition-all shadow-lg text-sm sm:text-base landscape:bottom-3 landscape:right-3 landscape:left-auto landscape:-translate-x-0 landscape:px-4 ${
          recognizedNames.length !== 0
            ? "bg-green-600 hover:bg-green-700 text-white cursor-pointer"
            : "bg-gray-700 text-gray-400 cursor-not-allowed"
        }`}
        aria-disabled={recognizedNames.length === 0}
      >
        <UserCheck className="w-4 h-4 sm:w-5 sm:h-5" />
        {recognizedNames.length === 0 ? "Waiting..." : "Mark Attendance"}
      </button>

      {markedNames.length > 0 && (
        <div className="absolute top-4 right-4 bg-gray-900/80 backdrop-blur-lg border border-gray-700 rounded-lg p-3 sm:p-4 shadow-lg w-56 sm:w-64 text-white landscape:top-3 landscape:right-3">
          <div className="flex items-center gap-2 mb-2">
            <CheckCircle2 className="w-4 h-4 text-green-400" />
            <h2 className="font-semibold text-xs sm:text-sm uppercase">
              Recently Marked
            </h2>
          </div>
          <ul className="space-y-1 text-xs sm:text-sm">
            {markedNames.map((name) => (
              <li key={name} className="flex items-center gap-1">
                <span className="inline-block w-1.5 h-1.5 bg-green-400 rounded-full" />
                {name}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
