import winston from 'winston';

const level =
  process.env.NODE_ENV === 'production' ? 'info' : 'debug';

export const logger = winston.createLogger({
  level,
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.errors({ stack: true }),
    winston.format.json()
  ),
  defaultMeta: { service: 'supermarket-api' },
  transports: [
    new winston.transports.Console({
      format: winston.format.combine(
        winston.format.colorize(),
        winston.format.printf(
          ({ level: lvl, message, timestamp, stack, ...meta }) => {
            const metaStr =
              Object.keys(meta).length > 0
                ? ` ${JSON.stringify(meta)}`
                : '';
            return `${String(timestamp)} [${lvl}]: ${stack ?? message}${metaStr}`;
          }
        )
      ),
    }),
  ],
});
