-- Adds genuine Solana-basket return columns alongside the existing global
-- momentum columns on `snapshots`, so the homepage "Global vs. Solana"
-- comparison can show two real, independently-measured numbers instead of
-- deriving one side from the other.
alter table snapshots add column if not exists solana_return_24h numeric;
alter table snapshots add column if not exists solana_return_7d numeric;
