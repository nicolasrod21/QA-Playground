-- Contadores para rate limiting (ventana fija). Se guardan en Postgres porque en Vercel
-- cada función serverless tiene su propia memoria.
CREATE TABLE rate_limits (
  key          TEXT        NOT NULL,
  window_start TIMESTAMPTZ NOT NULL,
  hits         INTEGER     NOT NULL DEFAULT 0,
  PRIMARY KEY (key, window_start)
);
CREATE INDEX idx_rate_limits_window ON rate_limits(window_start);

-- Las sesiones existentes guardaban el token en claro; ahora se guarda su SHA-256.
DELETE FROM sessions;
