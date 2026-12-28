/**
 * Werewolf / Mafia — gRPC Server
 * Implements: GameService, PhaseService, VoteService, ChatService, NarratorService
 * Architecture: In-memory state, all 4 gRPC RPC types implemented
 */

const grpc = require('@grpc/grpc-js');
const protoLoader = require('@grpc/proto-loader');
const path = require('path');
const { getNarration, getRoleNarration } = require('./narrator');

// ─────────────────────────────────────────────
// Load Protobuf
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

// ─────────────────────────────────────────────
// In-Memory Game State
// ─────────────────────────────────────────────
const gameState = {
  status: 'LOBBY',       // LOBBY | STARTING | NIGHT | DAY | GAME_OVER
  phase: 'LOBBY',
  dayCount: 0,
  players: {},           // { [id]: Player }
  votes: {},             // { [voterId]: targetId }
  werewolfVotes: {},     // { [voterId]: targetId } — night kill votes
  seerVote: null,        // targetId for seer
  winner: '',
  phaseTimer: null,
};

// Active streaming calls
const phaseSubscribers = new Set();         // ServerStream calls for PhaseService
const chatStreams = new Map();              // clientId → { call, role }
const narratorSubscribers = new Set();     // ServerStream calls for NarratorService

let globalChatHistory = [];

// Role pool
const ROLES = ['WEREWOLF', 'WEREWOLF', 'DOCTOR', 'SEER', 'VILLAGER', 'VILLAGER', 'VILLAGER', 'VILLAGER'];

// ─────────────────────────────────────────────
// Helper Utilities
// ─────────────────────────────────────────────
function generateId() {
  return Math.random().toString(36).substr(2, 9);
}

function getAlivePlayers() {
  return Object.values(gameState.players).filter(p => p.is_alive);
}

function getAliveWerewolves() {
  return Object.values(gameState.players).filter(p => p.is_alive && p.role === 'WEREWOLF');
}

function getAliveVillagers() {
  return Object.values(gameState.players).filter(p => p.is_alive && p.role !== 'WEREWOLF');
}

function broadcastPhaseEvent(event) {
  const deadSubs = [];
  phaseSubscribers.forEach(call => {
    try {
      call.write(event);
    } catch (e) {
      deadSubs.push(call);
    }
  });
  deadSubs.forEach(c => phaseSubscribers.delete(c));
}

function broadcastNarration(text, tone) {
  const event = { text, tone, timestamp: Date.now().toString() };
  const deadSubs = [];
  narratorSubscribers.forEach(call => {
    try {
      call.write(event);
    } catch (e) {
      deadSubs.push(call);
    }
  });
  deadSubs.forEach(c => narratorSubscribers.delete(c));
}

function broadcastChatMessage(message, skipHistory = false) {
  if (!skipHistory) {
    globalChatHistory.push(message);
    if (globalChatHistory.length > 500) globalChatHistory.shift();
  }
  
  chatStreams.forEach(({ call, role, is_alive, player_id }) => {
    try {
      // Role-based visibility filtering
      const channel = message.channel;
      if (channel === 'PUBLIC') {
        call.write(message);
      } else if (channel === 'WEREWOLF' && (role === 'WEREWOLF' || !gameState.players[player_id]?.is_alive)) {
        call.write(message);
      } else if (channel === 'DEAD' && !gameState.players[player_id]?.is_alive) {
        call.write(message);
      }
    } catch (e) {
      // Stream dead, will be cleaned up on disconnect
    }
  });
}

function getPlayersArray() {
  return Object.values(gameState.players).map(p => ({
    id: p.id,
    name: p.name,
    role: p.role,
    is_alive: p.is_alive,
    is_host: p.is_host,
  }));
}

// ─────────────────────────────────────────────
// Game Logic
// ─────────────────────────────────────────────
function checkWinCondition() {
  const wolves = getAliveWerewolves().length;
  const villagers = getAliveVillagers().length;

  if (wolves === 0) {
    return 'VILLAGERS';
  }
  if (wolves >= villagers) {
    return 'WEREWOLVES';
  }
  return null;
}

async function transitionToNight() {
  gameState.phase = 'NIGHT';
  gameState.status = 'NIGHT';
  gameState.votes = {};
  gameState.werewolfVotes = {};
  gameState.seerVote = null;
  gameState.doctorVote = null;
  gameState.dayCount += 1;

  const narration = getNarration('NIGHT_START', '', '', gameState.dayCount);
  broadcastNarration(narration.text, narration.tone);

  broadcastPhaseEvent({
    phase: 'NIGHT',
    day_count: gameState.dayCount,
    narrator_text: narration.text,
    players: getPlayersArray(),
    eliminated_player_id: '',
    winner: '',
    timestamp: Date.now().toString(),
    duration_seconds: 45
  });

  console.log(`[PHASE] Night ${gameState.dayCount} begins`);

  // Auto-advance to Day after 45 seconds
  clearTimeout(gameState.phaseTimer);
  gameState.phaseTimer = setTimeout(resolveNight, 45000);
}

function resolveNight() {
  if (gameState.status === 'GAME_OVER') return;

  // Tally werewolf kill votes
  const tally = {};
  Object.values(gameState.werewolfVotes).forEach(targetId => {
    tally[targetId] = (tally[targetId] || 0) + 1;
  });

  let killedPlayer = null;
  let shieldedId = "";
  if (Object.keys(tally).length > 0) {
    const topId = Object.keys(tally).sort((a, b) => tally[b] - tally[a])[0];
    if (gameState.players[topId] && gameState.players[topId].is_alive) {
      if (topId === gameState.doctorVote) {
        shieldedId = topId;
      } else {
        gameState.players[topId].is_alive = false;
        killedPlayer = gameState.players[topId];
      }
    }
  }

  const winner = checkWinCondition();
  if (winner) {
    return endGame(winner, killedPlayer);
  }

  transitionToDay(killedPlayer, shieldedId);
}

async function transitionToDay(killedPlayer, shieldedId) {
  gameState.phase = 'DAY';
  gameState.status = 'DAY';
  gameState.votes = {};

  let narrationText;
  let eliminatedId = '';

  if (killedPlayer) {
    eliminatedId = killedPlayer.id;
    const n = getNarration('DEATH_VILLAGER', killedPlayer.name, killedPlayer.role, gameState.dayCount);
    narrationText = n.text;
  } else if (shieldedId) {
    const n = getNarration('DAY_START', '', '', gameState.dayCount);
    narrationText = `The village was attacked, but the doctor's medicine saved ${gameState.players[shieldedId].name}! ` + n.text;
  } else {
    const n = getNarration('DAY_START', '', '', gameState.dayCount);
    narrationText = 'The village was untouched by the wolves tonight. ' + n.text;
  }

  broadcastNarration(narrationText, 'dramatic');

  broadcastPhaseEvent({
    phase: 'DAY',
    day_count: gameState.dayCount,
    narrator_text: narrationText,
    players: getPlayersArray(),
    eliminated_player_id: eliminatedId,
    winner: '',
    timestamp: Date.now().toString(),
    duration_seconds: 90
  });

  console.log(`[PHASE] Day ${gameState.dayCount} begins`);

  // Auto-advance to vote resolution after 90 seconds (1.5 mins)
  clearTimeout(gameState.phaseTimer);
  gameState.phaseTimer = setTimeout(resolveDay, 90000);
}

function resolveDay() {
  const tally = {};
  Object.values(gameState.votes).forEach(targetId => {
    tally[targetId] = (tally[targetId] || 0) + 1;
  });

  let lynchedPlayer = null;
  let maxVotes = 0;
  if (Object.keys(tally).length > 0) {
    const topId = Object.keys(tally).sort((a, b) => tally[b] - tally[a])[0];
    maxVotes = tally[topId];
    if (maxVotes >= 2 && gameState.players[topId] && gameState.players[topId].is_alive) {
      gameState.players[topId].is_alive = false;
      lynchedPlayer = gameState.players[topId];
    }
  }

  if (lynchedPlayer) {
    const n = getNarration('DEATH_LYNCH', lynchedPlayer.name, lynchedPlayer.role, gameState.dayCount);
    broadcastNarration(n.text, 'dark');
    broadcastChatMessage({
      sender_id: 'system',
      sender_name: 'The Narrator',
      content: n.text,
      channel: 'PUBLIC',
      role: 'SYSTEM',
      timestamp: Date.now().toString(),
    });
  } else {
    const skipText = "The village could not reach a consensus. Nobody was executed today.";
    broadcastNarration(skipText, 'hopeful');
    broadcastChatMessage({
      sender_id: 'system',
      sender_name: 'The Narrator',
      content: skipText,
      channel: 'PUBLIC',
      role: 'SYSTEM',
      timestamp: Date.now().toString(),
    });
  }

  const winner = checkWinCondition();
  if (winner) {
    return endGame(winner, lynchedPlayer);
  }

  transitionToNight();
}

function endGame(winner, lastVictim) {
  gameState.phase = 'GAME_OVER';
  gameState.status = 'GAME_OVER';
  gameState.winner = winner;
  clearTimeout(gameState.phaseTimer);

  const eventKey = winner === 'WEREWOLVES' ? 'GAME_OVER_WOLVES' : 'GAME_OVER_VILLAGERS';
  const n = getNarration(eventKey, lastVictim?.name || '', lastVictim?.role || '', gameState.dayCount, winner);

  broadcastNarration(n.text, winner === 'WEREWOLVES' ? 'dark' : 'hopeful');

  broadcastPhaseEvent({
    phase: 'GAME_OVER',
    day_count: gameState.dayCount,
    narrator_text: n.text,
    players: getPlayersArray(),
    eliminated_player_id: lastVictim?.id || '',
    winner,
    timestamp: Date.now().toString(),
  });

  console.log(`[GAME OVER] Winner: ${winner}`);
}

// ─────────────────────────────────────────────
// GameService Implementation
// ─────────────────────────────────────────────
function joinGame(call, callback) {
  const { player_name } = call.request;

  if (!player_name || player_name.trim() === '') {
    return callback({ code: grpc.status.INVALID_ARGUMENT, message: 'Player name cannot be empty.' });
  }

  if (gameState.status !== 'LOBBY') {
    return callback({ code: grpc.status.FAILED_PRECONDITION, message: 'Game is already in progress. Wait for next round.' });
  }

  const existingPlayer = Object.values(gameState.players).find(p => p.name === player_name.trim());
  if (existingPlayer) {
    return callback({ code: grpc.status.ALREADY_EXISTS, message: `Name "${player_name}" is already taken.` });
  }

  const playerId = generateId();
  const isHost = Object.keys(gameState.players).length === 0;

  gameState.players[playerId] = {
    id: playerId,
    name: player_name.trim(),
    role: 'UNASSIGNED',
    is_alive: true,
    is_host: isHost,
  };

  console.log(`[JOIN] ${player_name} joined (id=${playerId}, host=${isHost})`);

  callback(null, {
    player_id: playerId,
    player_name: player_name.trim(),
    success: true,
    message: isHost ? 'You are the Host. Start the game when all players have joined.' : 'Joined successfully. Waiting for the host to begin...',
    is_host: isHost,
  });
}

function assignRole(call, callback) {
  const { player_id } = call.request;
  const player = gameState.players[player_id];

  if (!player) {
    return callback({ code: grpc.status.NOT_FOUND, message: 'Player not found.' });
  }

  const narration = getRoleNarration(player.role);

  callback(null, {
    role: player.role,
    flavor_text: narration.text,
  });
}

function startGame(call, callback) {
  const { player_id } = call.request;
  const player = gameState.players[player_id];

  if (!player) {
    return callback({ code: grpc.status.NOT_FOUND, message: 'Player not found.' });
  }

  if (!player.is_host) {
    return callback({ code: grpc.status.PERMISSION_DENIED, message: 'Only the host can start the game.' });
  }

  const playerCount = Object.keys(gameState.players).length;
  if (playerCount < 4) {
    return callback({ code: grpc.status.FAILED_PRECONDITION, message: `Need at least 4 players. Currently have ${playerCount}.` });
  }

  if (gameState.status !== 'LOBBY') {
    return callback({ code: grpc.status.FAILED_PRECONDITION, message: 'Game is already running.' });
  }

  // Assign roles
  const playerList = Object.values(gameState.players);
  const count = playerList.length;
  const rolePool = [];
  
  // Calculate roles dynamically based on player count
  const wolfCount = count >= 7 ? 2 : 1;
  for(let i=0; i<wolfCount; i++) rolePool.push('WEREWOLF');
  
  // Only add special roles if there are enough players
  if (count >= 4) rolePool.push('SEER');
  if (count >= 5) rolePool.push('DOCTOR');
  
  // Fill the rest with Villagers
  while (rolePool.length < count) {
    rolePool.push('VILLAGER');
  }
  
  // Fisher-Yates shuffle
  for (let i = rolePool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [rolePool[i], rolePool[j]] = [rolePool[j], rolePool[i]];
  }

  playerList.forEach((p, i) => {
    p.role = rolePool[i] || 'VILLAGER';
  });

  gameState.status = 'STARTING';

  console.log('[GAME] Starting! Roles assigned:', playerList.map(p => `${p.name}=${p.role}`).join(', '));

  callback(null, { success: true, message: 'The game begins! Roles have been assigned. Check your role card.' });

  // Small delay then begin night
  setTimeout(transitionToNight, 3000);
}

function getGameState(call, callback) {
  callback(null, {
    phase: gameState.phase,
    day_count: gameState.dayCount,
    players: getPlayersArray(),
    status: gameState.status,
    winner: gameState.winner,
  });
}

function returnToLobby(call, callback) {
  if (gameState.status !== 'GAME_OVER') {
    return callback({ code: grpc.status.FAILED_PRECONDITION, message: 'Game is not over yet.' });
  }

  // Reset state variables but keep players
  gameState.status = 'LOBBY';
  gameState.phase = 'LOBBY';
  gameState.dayCount = 0;
  gameState.votes = {};
  gameState.werewolfVotes = {};
  gameState.seerVote = null;
  gameState.doctorVote = null;
  gameState.winner = '';
  clearTimeout(gameState.phaseTimer);

  globalChatHistory = [];

  Object.values(gameState.players).forEach(p => {
    p.is_alive = true;
    p.role = 'UNASSIGNED';
  });

  const lobbyNarration = getNarration('LOBBY');
  
  broadcastPhaseEvent({
    phase: 'LOBBY',
    day_count: 0,
    narrator_text: lobbyNarration.text + '\n\nThe village gathers once again. Waiting for the Host to begin a new nightmare.',
    players: getPlayersArray(),
    eliminated_player_id: '',
    winner: '',
    timestamp: Date.now().toString(),
  });

  console.log(`[GAME] Returned to Lobby. Waiting for host to start.`);
  callback(null, { success: true, message: 'Returned to Lobby' });
}

// ─────────────────────────────────────────────
// PhaseService Implementation — Server Streaming
// ─────────────────────────────────────────────
function subscribeToPhase(call) {
  phaseSubscribers.add(call);
  console.log(`[PHASE] New subscriber. Total: ${phaseSubscribers.size}`);

  // Send current state immediately
  call.write({
    phase: gameState.phase,
    day_count: gameState.dayCount,
    narrator_text: getNarration('LOBBY').text,
    players: getPlayersArray(),
    eliminated_player_id: '',
    winner: gameState.winner,
    timestamp: Date.now().toString(),
  });

  call.on('cancelled', () => {
    phaseSubscribers.delete(call);
    console.log(`[PHASE] Subscriber disconnected. Total: ${phaseSubscribers.size}`);
  });
}

// ─────────────────────────────────────────────
// VoteService Implementation
// ─────────────────────────────────────────────
function submitVote(call, callback) {
  const { voter_id, target_id, vote_type } = call.request;
  const voter = gameState.players[voter_id];
  const target = gameState.players[target_id];

  // Validation
  if (!voter) return callback({ code: grpc.status.NOT_FOUND, message: 'Voter not found.' });
  if (!target) return callback({ code: grpc.status.NOT_FOUND, message: 'Target player not found.' });
  if (!voter.is_alive) return callback({ code: grpc.status.PERMISSION_DENIED, message: 'You are dead. You cannot vote.' });
  if (!target.is_alive) return callback({ code: grpc.status.INVALID_ARGUMENT, message: 'Cannot vote for a dead player.' });
  if (voter_id === target_id && vote_type !== 'DOCTOR_HEAL') return callback({ code: grpc.status.INVALID_ARGUMENT, message: 'You cannot vote for yourself.' });

  if (vote_type === 'WEREWOLF_KILL') {
    if (gameState.phase !== 'NIGHT') return callback({ code: grpc.status.FAILED_PRECONDITION, message: 'Werewolf kills only happen at night.' });
    if (voter.role !== 'WEREWOLF') return callback({ code: grpc.status.PERMISSION_DENIED, message: 'Only werewolves can submit kill votes.' });
    if (gameState.werewolfVotes[voter_id]) return callback({ code: grpc.status.ALREADY_EXISTS, message: 'You have already submitted your kill vote.' });
    
    gameState.werewolfVotes[voter_id] = target_id;
    
    // Check if all wolves have voted
    const aliveWolves = getAliveWerewolves();
    const wolfVoteCount = Object.keys(gameState.werewolfVotes).length;
    if (wolfVoteCount >= aliveWolves.length) {
      clearTimeout(gameState.phaseTimer);
      setTimeout(resolveNight, 1000);
    }

    return callback(null, { success: true, message: `Kill vote cast for ${target.name}.`, target_id });
  }

  if (vote_type === 'SEER_REVEAL') {
    if (gameState.phase !== 'NIGHT') return callback({ code: grpc.status.FAILED_PRECONDITION, message: 'Seer visions only happen at night.' });
    if (voter.role !== 'SEER') return callback({ code: grpc.status.PERMISSION_DENIED, message: 'Only the seer can use this ability.' });
    if (gameState.seerVote) return callback({ code: grpc.status.ALREADY_EXISTS, message: 'You have already used your vision tonight.' });

    gameState.seerVote = target_id;
    console.log(`[VOTE] Seer ${voter.name} revealed ${target.name} (${target.role})`);
    
    return callback(null, { 
      success: true, 
      message: `The spirits whisper: ${target.name} walks as a ${target.role}.`,
      revealed_role: target.role 
    });
  }

  if (vote_type === 'DOCTOR_HEAL') {
    if (gameState.phase !== 'NIGHT') return callback({ code: grpc.status.FAILED_PRECONDITION, message: 'You can only heal at night.' });
    if (voter.role !== 'DOCTOR') return callback({ code: grpc.status.PERMISSION_DENIED, message: 'Only the doctor can heal.' });
    if (gameState.doctorVote) return callback({ code: grpc.status.ALREADY_EXISTS, message: 'You already protected someone tonight.' });

    gameState.doctorVote = target_id;
    console.log(`[VOTE] Doctor ${voter.name} protected ${target.name}`);

    return callback(null, { success: true, message: `You watch over ${target.name} tonight.` });
  }

  if (vote_type === 'LYNCH') {
    if (gameState.phase !== 'DAY') return callback({ code: grpc.status.FAILED_PRECONDITION, message: 'Lynch voting only happens during the day.' });
    if (gameState.votes[voter_id]) return callback({ code: grpc.status.ALREADY_EXISTS, message: 'Voting already submitted. You cannot change your vote.' });

    gameState.votes[voter_id] = target_id;

    const alivePlayers = getAlivePlayers();
    const voteCount = Object.keys(gameState.votes).length;
    if (voteCount >= alivePlayers.length) {
      clearTimeout(gameState.phaseTimer);
      setTimeout(resolveDay, 1000);
    }

    return callback(null, { success: true, message: `Vote cast for ${target.name}.`, target_id });
  }

  return callback({ code: grpc.status.INVALID_ARGUMENT, message: 'Invalid vote type.' });
}

function streamVotes(call, callback) {
  const tallied = {};
  
  call.on('data', (voteRequest) => {
    const { voter_id, target_id, vote_type } = voteRequest;
    const voter = gameState.players[voter_id];
    const target = gameState.players[target_id];

    if (!voter || !voter.is_alive || !target || !target.is_alive || voter_id === target_id) return;
    
    tallied[target_id] = (tallied[target_id] || 0) + 1;
  });

  call.on('end', () => {
    let eliminatedId = '';
    let eliminatedName = '';
    let maxVotes = 0;

    const tallies = Object.entries(tallied).map(([tid, count]) => ({
      target_id: tid,
      target_name: gameState.players[tid]?.name || 'Unknown',
      count,
    }));

    tallies.forEach(t => {
      if (t.count > maxVotes) {
        maxVotes = t.count;
        eliminatedId = t.target_id;
        eliminatedName = t.target_name;
      }
    });

    callback(null, {
      eliminated_id: eliminatedId,
      eliminated_name: eliminatedName,
      vote_count: maxVotes,
      tallies,
    });
  });
}

// ─────────────────────────────────────────────
// ChatService Implementation — Bi-directional Streaming
// ─────────────────────────────────────────────
function chatStream(call) {
  let playerId = null;

  call.on('data', (message) => {
    const { sender_id } = message;

    if (!playerId) {
      playerId = sender_id;
      const player = gameState.players[playerId];
      if (player) {
        chatStreams.set(playerId, {
          call,
          role: player.role,
          is_alive: player.is_alive,
          player_id: playerId,
        });
        console.log(`[CHAT] ${player.name} connected to chat (role: ${player.role})`);
        
        // Replay history to this specific new client
        globalChatHistory.forEach(msg => {
          const channel = msg.channel;
          let shouldSend = false;
          if (channel === 'PUBLIC') shouldSend = true;
          else if (channel === 'WEREWOLF' && (player.role === 'WEREWOLF' || !player.is_alive)) shouldSend = true;
          else if (channel === 'DEAD' && !player.is_alive) shouldSend = true;
          
          if (shouldSend) {
            try { call.write(msg); } catch(e) {}
          }
        });
      }
    }

    if (message.channel === 'JOIN') return;

    const player = gameState.players[sender_id];
    if (!player) return;

    // Dead player validation
    if (!player.is_alive && message.channel !== 'DEAD') {
      const ghostWarning = {
        sender_id: 'system',
        sender_name: 'System',
        content: '⚠ You are dead. You cannot speak to the living.',
        channel: 'DEAD',
        role: 'SYSTEM',
        timestamp: Date.now().toString(),
      };
      
      try { call.write(ghostWarning); } catch(e) {}
      return;
    }

    // Night chat restriction for non-wolves
    if (gameState.phase === 'NIGHT' && player.role !== 'WEREWOLF' && player.is_alive) {
      const silenceWarning = {
        sender_id: 'system',
        sender_name: 'System',
        content: '🌙 The night silences all mortal voices. Only the wolves speak now.',
        channel: 'PUBLIC',
        role: 'SYSTEM',
        timestamp: Date.now().toString(),
      };
      
      try { call.write(silenceWarning); } catch(e) {}
      return;
    }

    const outMessage = {
      sender_id,
      sender_name: player.name,
      content: message.content,
      channel: message.channel,
      role: player.role,
      timestamp: Date.now().toString(),
    };

    broadcastChatMessage(outMessage);
    console.log(`[CHAT] [${message.channel}] ${player.name}: ${message.content}`);
  });

  call.on('end', () => {
    if (playerId) {
      chatStreams.delete(playerId);
      console.log(`[CHAT] ${playerId} disconnected from chat`);
    }
    call.end();
  });

  call.on('cancelled', () => {
    if (playerId) chatStreams.delete(playerId);
  });
}

// ─────────────────────────────────────────────
// NarratorService Implementation
// ─────────────────────────────────────────────
function getNarrationRPC(call, callback) {
  const { event_type, player_name, player_role, day_count, winner } = call.request;
  const result = getNarration(event_type, player_name, player_role, parseInt(day_count) || 1, winner);
  callback(null, result);
}

function streamNarration(call) {
  narratorSubscribers.add(call);
  console.log(`[NARRATOR] New subscriber. Total: ${narratorSubscribers.size}`);

  call.write({
    text: getNarration('LOBBY').text,
    tone: 'mysterious',
    timestamp: Date.now().toString(),
  });

  call.on('cancelled', () => {
    narratorSubscribers.delete(call);
    console.log(`[NARRATOR] Subscriber disconnected. Total: ${narratorSubscribers.size}`);
  });
}

// ─────────────────────────────────────────────
// Server Startup
// ─────────────────────────────────────────────
function main() {
  const server = new grpc.Server();

  server.addService(proto.GameService.service, {
    JoinGame: joinGame,
    AssignRole: assignRole,
    StartGame: startGame,
    GetGameState: getGameState,
    ReturnToLobby: returnToLobby,
  });

  server.addService(proto.PhaseService.service, {
    SubscribeToPhase: subscribeToPhase,
  });

  server.addService(proto.VoteService.service, {
    SubmitVote: submitVote,
    StreamVotes: streamVotes,
  });

  server.addService(proto.ChatService.service, {
    ChatStream: chatStream,
  });

  server.addService(proto.NarratorService.service, {
    GetNarration: getNarrationRPC,
    StreamNarration: streamNarration,
  });

  const address = '0.0.0.0:50051';
  server.bindAsync(address, grpc.ServerCredentials.createInsecure(), (err, port) => {
    if (err) {
      console.error('[ERROR] Could not bind server:', err);
      process.exit(1);
    }
    console.log('');
    console.log('╔══════════════════════════════════════════╗');
    console.log('║   🐺 WEREWOLF gRPC Server — RUNNING     ║');
    console.log(`║   Listening on port ${port}               ║`);
    console.log('║   Services: Game, Phase, Vote, Chat,    ║');
    console.log('║             Narrator                    ║');
    console.log('╚══════════════════════════════════════════╝');
    console.log('');
  });
}

main();
