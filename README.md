# 🐺 Werewolf / Mafia gRPC Game Engine

A full-stack, real-time multiplayer implementation of the classic social deduction game (Werewolf/Mafia) using a **gRPC Client-Server architecture** and a stunning, dark-fantasy web UI.

## Architecture & Tech Stack

This project uses the **BFF (Backend-for-Frontend)** pattern to bridge web browsers with the gRPC backend:

- **Back-End (gRPC Server):** Node.js + `@grpc/grpc-js`
  - Maintains in-memory game state.
  - Implements all 4 types of gRPC Remote Procedure Calls (Unary, Server-Side Streaming, Client-Side Streaming, Bi-Directional Streaming).
  - Includes a dynamic AI Narrator service for dramatic phase events.
- **BFF (Web Client Server):** Node.js + Express + `Socket.io`
  - Acts as the gRPC client, bridging browser WebSocket communication to gRPC streams.
- **Front-End:** Vanilla HTML, CSS, JavaScript
  - Original Dark Gothic aesthetic.
  - Custom SVG iconography (No Emoji used!).
  - Responsive design and real-time chat/voting.

## Prerequisites

- Node.js (v16 or higher)
- npm

## Setup Instructions

### 1. Install Dependencies

Open your terminal and install dependencies for both the gRPC Server and Web Client:

```bash
# Install server dependencies
cd grpc-server
npm install

# Install web client dependencies
cd ../web-client
npm install
```

### 2. Start the Servers

You need to run two terminal processes.

**Terminal 1 — Start the gRPC Server:**
```bash
cd grpc-server
npm start
# The gRPC Server runs on localhost:50051
```

**Terminal 2 — Start the BFF Web Server:**
```bash
cd web-client
npm start
# The Web Client runs on localhost:3001
```

### 3. Play the Game
Open your web browser and navigate to:
**http://localhost:3001**

Open multiple tabs (at least 4) to simulate players joining the village. The first player to join will be the designated **Host** who can start the game once enough players are gathered.

## gRPC Services Overview

The Protobuf definition (`proto/werewolf.proto`) specifies these interconnected services:

1. **GameService** (Unary RPCs)
   - Joining the game lobby, synchronizing state, starting the game, and assigning roles.
2. **PhaseService** (Server-side Streaming)
   - Broadcasts the Day/Night cycle real-time updates to every connected client.
3. **VoteService** (Unary & Client-side Streaming)
   - Handles elimination voting during the day phase and wolf-specific kill tracking at night.
4. **ChatService** (Bi-directional Streaming)
   - Real-time messaging with **strict role-based visibility rules** (e.g., dead players can't talk to the living, only wolves can talk at night).
5. **NarratorService** (Unary & Server-side Streaming)
   - AI dramatic storytelling engine issuing customized lore text for each game event. 
