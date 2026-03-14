import { io } from 'socket.io-client';

const socket = io('http://localhost:5000', {
  autoConnect: true,
  reconnection: true,
  reconnectionAttempts: 10,
  reconnectionDelay: 1000,
});

socket.on('connect', () => {
  console.log('🔌 Connected to AgenticOffice real-time server');
});

socket.on('disconnect', () => {
  console.log('🔌 Disconnected from server');
});

export default socket;
