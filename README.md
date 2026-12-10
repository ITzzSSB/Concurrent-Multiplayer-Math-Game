# Concurrent Multiplayer Math Game

A real-time multiplayer math game where players compete to solve the same math problem. The first player to submit the correct answer wins the round. Built to demonstrate robust handling of high-concurrency race conditions, atomic database operations, and real-time WebSocket communication across multiple server instances.

##  Live Demo
- **Frontend:** (https://concurrent-multiplayer-math-game.vercel.app/)
- **Backend API:** ----

---

## 🏗️ Architecture & Tech Stack

- **Frontend:** React, TypeScript, Vite, Tailwind CSS (Deployed on Vercel)
- **Backend:** Python, FastAPI, SQLAlchemy (Deployed on Render)
- **Database:** PostgreSQL via Supabase (ACID compliant, source of truth)
- **Message Broker:** Redis via Upstash (Pub/Sub for cross-instance WebSockets)

### System Architecture
```mermaid
flowchart LR
    P1[Player A] --> LB[Load Balancer]
    P2[Player B] --> LB
    P3[Player C] --> LB
    
    LB --> B1[FastAPI Instance 1]
    LB --> B2[FastAPI Instance 2]
    
    B1 --> PG[(PostgreSQL)]
    B2 --> PG
    
    B1 <--> RD[(Redis Pub/Sub)]
    B2 <--> RD
