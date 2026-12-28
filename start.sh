#!/bin/bash

echo "========================================="
echo "  🐺 WEREWOLF GAME ENGINE INITIATING...  "
echo "========================================="

echo "Starting gRPC Backend Server on port 50051..."
(cd grpc-server && npm start) &
BACKEND_PID=$!

sleep 2 # wait a moment for the backend to bind

echo "Starting Web Client Frontend on port 3001..."
(cd web-client && npm start) &
FRONTEND_PID=$!

echo ""
echo "ALL SYSTEMS ONLINE."
echo " Open your browser: http://localhost:3001"
echo "Press [ CTRL + C ] anytime to properly stop both servers."
echo "========================================="

# Trap CTRL+C (SIGINT) to kill both background processes
trap "echo -e '\n\nForce shutting down servers...'; kill $BACKEND_PID $FRONTEND_PID 2>/dev/null; echo 'Servers successfully stopped. Goodbye!'; exit" INT TERM

# Wait to keep the script running and listening for the trap
wait $FRONTEND_PID
