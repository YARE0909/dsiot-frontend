"use client";

import { useState, useRef, useEffect, ChangeEvent, FormEvent } from "react";
import { User, Camera, Image as ImageIcon, X, Loader2 } from "lucide-react";
import toast, { Toaster } from "react-hot-toast";

export default function Register() {
  const [name, setName] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraLoading, setCameraLoading] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const startCamera = async () => {
    setCameraLoading(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true });

      if (!videoRef.current) {
        console.error("Video ref is not yet available");
        toast.error("Video element not ready. Try again.");
        return;
      }

      videoRef.current.srcObject = stream;
      setCameraActive(true);

      await new Promise<void>((resolve) => {
        videoRef.current!.onloadedmetadata = () => resolve();
      });

      await videoRef.current.play();
      toast.success("Camera started successfully!");
    } catch (err) {
      console.error("Camera error:", err);
      toast.error("Unable to access camera");
    } finally {
      setCameraLoading(false);
    }
  };

  const stopCamera = () => {
    if (videoRef.current?.srcObject) {
      const tracks = (videoRef.current.srcObject as MediaStream).getTracks();
      tracks.forEach((t) => t.stop());
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
  };

  const capturePhoto = () => {
    if (!videoRef.current || !canvasRef.current) return;
    const ctx = canvasRef.current.getContext("2d");
    if (!ctx) return;

    const { videoWidth, videoHeight } = videoRef.current;
    canvasRef.current.width = videoWidth;
    canvasRef.current.height = videoHeight;
    ctx.drawImage(videoRef.current, 0, 0, videoWidth, videoHeight);

    canvasRef.current.toBlob(
      (blob) => {
        if (blob) {
          const imgFile = new File([blob], "captured.jpg", { type: "image/jpeg" });
          setFile(imgFile);
          stopCamera();
          toast.success("Photo captured successfully!");
        }
      },
      "image/jpeg",
      0.95
    );
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files?.[0]) {
      setFile(e.target.files[0]);
      stopCamera();
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!name || !file) {
      toast.error("Please enter a name and select or capture a photo");
      return;
    }

    setLoading(true);
    const formData = new FormData();
    formData.append("name", name);
    formData.append("file", file);

    try {
      const res = await fetch("http://localhost:8000/register_face", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();

      if (res.ok) {
        toast.success(data.message || "User registered successfully!");
        setName("");
        setFile(null);
        (document.getElementById("fileInput") as HTMLInputElement).value = "";
      } else {
        toast.error(data.message || "Failed to register user");
      }
    } catch {
      toast.error("Network or server error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    return () => stopCamera();
  }, []);

  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-gradient-to-br from-gray-950 to-gray-900 px-4">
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

      <div className="w-full max-w-md bg-gray-900/80 backdrop-blur-lg rounded-2xl shadow-2xl p-6 border border-gray-800 transition-transform duration-300">
        <h1 className="text-2xl sm:text-3xl font-semibold text-white text-center mb-6 flex items-center justify-center gap-2">
          <User className="w-6 h-6 text-blue-500" /> Register New User
        </h1>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label htmlFor="name" className="block text-sm text-gray-300 font-medium mb-1">
              Full Name
            </label>
            <input
              id="name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Enter full name"
              className="w-full p-2.5 rounded-md bg-gray-800 text-white focus:ring-2 focus:ring-blue-500 outline-none placeholder-gray-400"
              required
            />
          </div>

          <div>
            <label className="block text-sm text-gray-300 font-medium mb-2">Face Image</label>

            {/* always render the video element so ref is never null */}
            <div className={`${cameraActive ? "relative mb-3 h-64" : "hidden"} rounded-lg overflow-hidden border border-gray-700 bg-black`}>
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className="w-full h-full object-cover"
              />
              {cameraActive && (
                <button
                  type="button"
                  onClick={stopCamera}
                  className="absolute top-2 right-2 bg-black/50 hover:bg-black/70 text-white p-1.5 rounded-full cursor-pointer"
                >
                  <X size={16} />
                </button>
              )}
            </div>

            {!file && !cameraActive && (
              <div className="flex flex-col items-center justify-center border-2 border-dashed border-gray-700 rounded-lg p-6 text-gray-400 mb-2 bg-gray-800/40 transition hover:border-blue-500">
                <ImageIcon className="w-10 h-10 mb-2" />
                <p className="text-sm">Upload or capture a face image</p>
              </div>
            )}

            {file && (
              <div className="relative mb-3">
                <img
                  src={URL.createObjectURL(file)}
                  alt="Preview"
                  className="rounded-lg w-full object-cover border border-gray-700"
                  onLoad={(e) => URL.revokeObjectURL(e.currentTarget.src)}
                />
                <button
                  type="button"
                  onClick={() => setFile(null)}
                  className="absolute top-2 right-2 bg-black/50 hover:bg-black/70 text-white p-1.5 rounded-full cursor-pointer"
                >
                  <X size={16} />
                </button>
              </div>
            )}

            <canvas ref={canvasRef} className="hidden" />

            <div className="flex gap-3 justify-center flex-wrap mt-5">
              {!cameraActive && (
                <button
                  type="button"
                  onClick={startCamera}
                  disabled={cameraLoading}
                  className="flex items-center gap-2 bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-md transition disabled:opacity-50 cursor-pointer"
                >
                  {cameraLoading ? (
                    <Loader2 className="animate-spin w-4 h-4" />
                  ) : (
                    <Camera size={18} />
                  )}
                  {cameraLoading ? "Starting..." : "Use Camera"}
                </button>
              )}

              {cameraActive && (
                <button
                  type="button"
                  onClick={capturePhoto}
                  className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-md transition cursor-pointer"
                >
                  <Camera size={18} /> Capture
                </button>
              )}

              <label className="flex items-center gap-2 bg-gray-700 hover:bg-gray-600 text-white px-4 py-2 rounded-md cursor-pointer transition">
                <ImageIcon size={18} />
                Upload
                <input
                  id="fileInput"
                  type="file"
                  accept="image/*"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </label>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading || (!file && !cameraActive)}
            className="w-full flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 text-white font-semibold py-2.5 rounded-md transition disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
          >
            {loading ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin" /> Registering...
              </>
            ) : (
              "Register"
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
