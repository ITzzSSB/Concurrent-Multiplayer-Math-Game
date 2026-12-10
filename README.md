# Concurrent Multiplayer Math Game

**Ethinos Digital Marketing â€” System Design Interview Answer**

A real-time multiplayer math game where the first user to submit the correct answer wins the round â€” guaranteed to be exactly one winner, even when several players submit simultaneously from different backend instances.

**Stack:** Python Â· FastAPI Â· SQLAlchemy Â· PostgreSQL (Supabase) Â· Redis Â· WebSockets Â· React Â· TypeScript Â· Vite Â· Tailwind CSS

---

## The 7 Questions from the PDF (with answers)

### 1. Concurrency control â€” how do we handle simultaneous correct submissions?

**Answer:** The database decides. Every correct answer triggers a **single conditional UPDATE**:

```sql
UPDATE game_rounds
SET winner_id    = :player_id,
    winner_name  = :player_name,
    status       = 'finished',
    finished_at  = now()
WHERE id         = :round_id
  AND status     = 'active'
  AND winner_id IS NULL
RETURNING id;