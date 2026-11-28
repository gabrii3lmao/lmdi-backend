import { Server as HttpServer } from "http";
import { Server, type Socket } from "socket.io";
import { verifyAccessToken } from "./jwtService.js";

let io: Server | null = null;

// Mesmas origens do CORS HTTP (FRONTEND_URLS/FRONTEND_URL). O localhost só
// entra fora de produção.
function allowedOrigins(): string[] {
  const urls = (process.env.FRONTEND_URLS ?? process.env.FRONTEND_URL ?? "")
    .split(",")
    .map((url) => url.trim())
    .filter(Boolean);
  return process.env.NODE_ENV === "production"
    ? urls
    : [...urls, "http://localhost:5173"];
}

export function setupSocket(server: HttpServer) {
  io = new Server(server, {
    cors: {
      origin: allowedOrigins(),
      credentials: true,
    },
  });

  io.use((socket: Socket, next) => {
    const token = socket.handshake.auth?.token;
    if (!token) {
      return next(new Error("Token não fornecido"));
    }
    try {
      const decoded = verifyAccessToken(token) as { id: string };
      socket.data.userId = decoded.id;
      next();
    } catch {
      next(new Error("Token inválido"));
    }
  });

  io.on("connection", (socket: Socket) => {
    socket.join(`user:${socket.data.userId}`);
  });

  return io;
}

export function getIO(): Server | null {
  return io;
}
