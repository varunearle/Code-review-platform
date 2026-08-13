"use client";

import { io, Socket } from "socket.io-client";

let socket: Socket | null = null;

export function getSocket(): Socket {
  if (!socket) {
    socket = io({
      path: "/socket.io",
      autoConnect: true,
    });
  }
  return socket;
}

export type PresenceEntry = {
  socketId: string;
  userId: string;
  name: string;
  avatarColor: string;
  fileId: string | null;
  line: number | null;
};
