/**
 * Werewolf BFF Web Client Server
 * Express + Socket.io → bridges browser clients to gRPC backend
 */

const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const grpc = require('@grpc/grpc-js');
const protoLoader = require('@grpc/proto-loader');
const path = require('path');

// ─────────────────────────────────────────────
// Load Proto + Create gRPC Clients
// ─────────────────────────────────────────────
const PROTO_PATH = path.join(__dirname, '../proto/werewolf.proto');
const packageDef = protoLoader.loadSync(PROTO_PATH, {
  keepCase: true,
  longs: String,
  enums: String,
  defaults: true,
  oneofs: true,
});
const proto = grpc.loadPackageDefinition(packageDef).werewolf;

const GRPC_HOST = 'localhost:50051';
const creds = grpc.credentials.createInsecure();

const gameClient = new proto.GameService(GRPC_HOST, creds);
const phaseClient = new proto.PhaseService(GRPC_HOST, creds);
const voteClient = new proto.VoteService(GRPC_HOST, creds);
const chatClient = new proto.ChatService(GRPC_HOST, creds);
const narratorClient = new proto.NarratorService(GRPC_HOST, creds);

// ─────────────────────────────────────────────
// Socket → Active Streams Map
// ─────────────────────────────────────────────
const socketStreams = new Map(); // socketId → { chatCall, phaseCall, narratorCall }

// ─────────────────────────────────────────────
// Express + Socket.io Setup
// ─────────────────────────────────────────────
const app = express();
const httpServer = http.createServer(app);
const io = new Server(httpServer, { cors: { origin: '*' } });

app.use(express.static(path.join(__dirname, 'public')));
app.use(express.json());

// Serve game.html explicitly
app.get('/game', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'game.html'));
});

// ─────────────────────────────────────────────
// Socket.io Event Handlers
// ─────────────────────────────────────────────
io.on('connection', (socket) => {
  console.log(`[WEB] Client connected: ${socket.id}`);
  socketStreams.set(socket.id, {});

  // ── JOIN GAME (Unary) ──────────────────────
  socket.on('join_game', (data, ack) => {
    gameClient.JoinGame({ player_name: data.name }, (err, response) => {
      if (err) {
        const msg = err.metadata?.get('custom-error-message')?.[0] || err.message;
        return ack({ success: false, error: parseGrpcError(err) });
      }
      ack({ success: true, data: response });
    });
  });

  // ── GET GAME STATE (Unary) ─────────────────
  socket.on('get_state', (data, ack) => {
    gameClient.GetGameState({ player_id: data.player_id }, (err, response) => {
      if (err) return ack({ success: false, error: parseGrpcError(err) });
      ack({ success: true, data: response });
    });
  });

  // ── ASSIGN ROLE (Unary) ───────────────────
  socket.on('get_role', (data, ack) => {
    gameClient.AssignRole({ player_id: data.player_id }, (err, response) => {
      if (err) return ack({ success: false, error: parseGrpcError(err) });
      ack({ success: true, data: response });
    });
  });

  // ── START GAME (Unary) ────────────────────
  socket.on('start_game', (data, callback) => {
    gameClient.StartGame({ player_id: data.player_id }, (err, response) => {
      if (err) return callback({ success: false, error: err.details });
      callback({ success: true, data: response });
    });
  });

  socket.on('return_lobby', (data, callback) => {
    gameClient.ReturnToLobby({}, (err, response) => {
      if (err) return callback({ success: false, error: err.details });
      callback({ success: true, data: response });
    });
  });

  // ── SUBSCRIBE PHASE (Server-streaming) ────
  socket.on('subscribe_phase', (data) => {
    const streams = socketStreams.get(socket.id) || {};

    // Clean up existing phase stream
    if (streams.phaseCall) {
      try { streams.phaseCall.cancel(); } catch(e) {}
    }

    const call = phaseClient.SubscribeToPhase({});
    streams.phaseCall = call;
    socketStreams.set(socket.id, streams);

    call.on('data', (event) => {
      socket.emit('phase_update', event);
    });

    call.on('error', (err) => {
      if (err.code !== grpc.status.CANCELLED) {
        socket.emit('grpc_error', { context: 'phase', error: parseGrpcError(err) });
      }
    });

    call.on('end', () => {
      socket.emit('phase_ended');
    });
  });

  // ── SUBSCRIBE NARRATOR (Server-streaming) ─
  socket.on('subscribe_narrator', () => {
    const streams = socketStreams.get(socket.id) || {};

    if (streams.narratorCall) {
      try { streams.narratorCall.cancel(); } catch(e) {}
    }

    const call = narratorClient.StreamNarration({});
    streams.narratorCall = call;
    socketStreams.set(socket.id, streams);

    call.on('data', (event) => {
      socket.emit('narrator_event', event);
    });

    call.on('error', (err) => {
      if (err.code !== grpc.status.CANCELLED) {
        socket.emit('grpc_error', { context: 'narrator', error: parseGrpcError(err) });
      }
    });
  });

  // ── OPEN CHAT STREAM (Bi-directional) ─────
  socket.on('open_chat', (data) => {
    const streams = socketStreams.get(socket.id) || {};

    if (streams.chatCall) {
      try { streams.chatCall.end(); } catch(e) {}
    }

    const call = chatClient.ChatStream();
    streams.chatCall = call;
    socketStreams.set(socket.id, streams);
    
    // Register stream on backend immediately so history flushes before first message
    try {
      call.write({
        sender_id: data.player_id,
        sender_name: 'SYSTEM',
        content: '',
        channel: 'JOIN',
        role: 'SYSTEM',
        timestamp: Date.now().toString(),
      });
    } catch(e) {}

    call.on('data', (message) => {
      socket.emit('chat_message', message);
    });

    call.on('error', (err) => {
      if (err.code !== grpc.status.CANCELLED) {
        socket.emit('grpc_error', { context: 'chat', error: parseGrpcError(err) });
      }
    });

    call.on('end', () => {
      socket.emit('chat_ended');
    });
  });

  // ── SEND CHAT MESSAGE (via existing stream) ─
  socket.on('send_message', (data) => {
    const streams = socketStreams.get(socket.id);
    if (!streams || !streams.chatCall) {
      return socket.emit('grpc_error', { context: 'chat', error: 'Chat stream not open. Please reconnect.' });
    }

    try {
      streams.chatCall.write({
        sender_id: data.player_id,
        sender_name: data.player_name,
        content: data.content,
        channel: data.channel || 'PUBLIC',
        role: data.role || 'VILLAGER',
        timestamp: Date.now().toString(),
      });
    } catch (e) {
      socket.emit('grpc_error', { context: 'chat', error: 'Failed to send message: ' + e.message });
    }
  });

  // ── SUBMIT VOTE (Unary) ───────────────────
  socket.on('submit_vote', (data, ack) => {
    voteClient.SubmitVote({
      voter_id: data.voter_id,
      target_id: data.target_id,
      vote_type: data.vote_type,
    }, (err, response) => {
      if (err) return ack({ success: false, error: parseGrpcError(err) });
      ack({ success: true, data: response });
    });
  });

  // ── GET NARRATION (Unary) ─────────────────
  socket.on('get_narration', (data, ack) => {
    narratorClient.GetNarration({
      event_type: data.event_type,
      player_name: data.player_name || '',
      player_role: data.player_role || '',
      day_count: data.day_count || 1,
      winner: data.winner || '',
    }, (err, response) => {
      if (err) return ack({ success: false, error: parseGrpcError(err) });
      ack({ success: true, data: response });
    });
  });

  // ── DISCONNECT ────────────────────────────
  socket.on('disconnect', () => {
    console.log(`[WEB] Client disconnected: ${socket.id}`);
    cleanupStreams(socket.id);
  });
});

function cleanupStreams(socketId) {
  const streams = socketStreams.get(socketId);
  if (!streams) return;

  if (streams.phaseCall) try { streams.phaseCall.cancel(); } catch(e) {}
  if (streams.narratorCall) try { streams.narratorCall.cancel(); } catch(e) {}
  if (streams.chatCall) try { streams.chatCall.end(); } catch(e) {}

  socketStreams.delete(socketId);
}

function parseGrpcError(err) {
  const codeMessages = {
    [grpc.status.NOT_FOUND]: 'Player or target not found.',
    [grpc.status.PERMISSION_DENIED]: err.message || 'Permission denied.',
    [grpc.status.FAILED_PRECONDITION]: err.message || 'Action not allowed in current game state.',
    [grpc.status.ALREADY_EXISTS]: err.message || 'Duplicate action detected.',
    [grpc.status.INVALID_ARGUMENT]: err.message || 'Invalid input provided.',
    [grpc.status.UNAVAILABLE]: 'Game server is unreachable. Please try again.',
  };
  return codeMessages[err.code] || err.message || 'An unknown error occurred.';
}

// ─────────────────────────────────────────────
// Start Server
// ─────────────────────────────────────────────
const PORT = process.env.PORT || 3001;
httpServer.listen(PORT, () => {
  console.log('');
  console.log('╔══════════════════════════════════════════╗');
  console.log('║   🌐 WEREWOLF Web Client — RUNNING      ║');
  console.log(`║   http://localhost:${PORT}                 ║`);
  console.log('║   Bridge: Socket.io ↔ gRPC              ║');
  console.log('╚══════════════════════════════════════════╝');
  console.log('');
});
