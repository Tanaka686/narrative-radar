# Data Dictionary

## narratives
| column | type | notes |
|---|---|---|
| id | uuid | pk |
| slug | text | unique, e.g. "artificial-intelligence" |
| label | text | display name |
| coingecko_category_id | text | maps to CoinGecko category |
| created_at | timestamptz | |

## curated_tokens
| column | type | notes |
|---|---|---|
| id | uuid | pk |
| narrative_id | uuid | fk -> narratives |
| coingecko_id | text | CoinGecko coin id |
| symbol | text | |
| solana_mint_address | text | |
| pool_address | text | primary DEX pool to track on-chain |
| added_at | timestamptz | |
| version | int | increments on reclassification |

## snapshots
| column | type | notes |
|---|---|---|
| id | uuid | pk |
| narrative_id | uuid | fk |
| captured_at | timestamptz | ingestion run timestamp |
| global_momentum_24h / 7d / 30d | numeric | from CoinGecko category data |
| dex_volume | numeric | aggregated across curated tokens' pools |
| liquidity | numeric | |
| tx_count | numeric | |
| holder_count | numeric | |

## scores
| column | type | notes |
|---|---|---|
| id | uuid | pk |
| narrative_id | uuid | fk |
| snapshot_id | uuid | fk |
| score | numeric | 0-100 |
| components | jsonb | { component: { raw, normalized, weight, contribution } } |
| confidence | text | High / Medium / Low |

## divergence_flags
| column | type | notes |
|---|---|---|
| id | uuid | pk |
| narrative_id | uuid | fk |
| snapshot_id | uuid | fk |
| direction | text | "global_ahead" / "solana_ahead" |
| detail | text | human-readable explanation |
