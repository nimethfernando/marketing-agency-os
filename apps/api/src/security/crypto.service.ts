import crypto from 'node:crypto';
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

const PREFIX = 'v1:';

@Injectable()
export class CryptoService {
  private readonly logger = new Logger(CryptoService.name);
  private readonly key: Buffer;

  constructor(private readonly config: ConfigService) {
    const rawKey = this.config.get<string>('CREDENTIALS_ENCRYPTION_KEY')?.trim();
    if (rawKey) {
      if (/^[0-9a-fA-F]{64}$/.test(rawKey)) {
        this.key = Buffer.from(rawKey, 'hex');
      } else {
        this.key = crypto.createHash('sha256').update(rawKey).digest();
      }
    } else {
      if (this.config.get<string>('NODE_ENV') === 'production') {
        this.logger.warn(
          'CREDENTIALS_ENCRYPTION_KEY is not set; deriving encryption key from JWT_SECRET. Set a dedicated CREDENTIALS_ENCRYPTION_KEY in production.',
        );
      }
      const fallback = this.config.getOrThrow<string>('JWT_SECRET');
      this.key = crypto.createHash('sha256').update(`nimeth-vault:${fallback}`).digest();
    }
  }

  /** Encrypts a sensitive API key or token with AES-256-GCM. */
  encrypt(plaintext: string): string {
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv('aes-256-gcm', this.key, iv);
    const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
    const tag = cipher.getAuthTag();
    return `${PREFIX}${iv.toString('base64')}:${tag.toString('base64')}:${encrypted.toString('base64')}`;
  }

  /** Decrypts a stored AES-256-GCM ciphertext. */
  decrypt(payload: string): string {
    if (!payload.startsWith(PREFIX)) {
      throw new Error('Unsupported encrypted payload format');
    }
    const parts = payload.slice(PREFIX.length).split(':');
    if (parts.length !== 3) throw new Error('Corrupted encrypted payload');
    const [ivB64, tagB64, dataB64] = parts;
    const iv = Buffer.from(ivB64, 'base64');
    const tag = Buffer.from(tagB64, 'base64');
    const data = Buffer.from(dataB64, 'base64');
    const decipher = crypto.createDecipheriv('aes-256-gcm', this.key, iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(data), decipher.final()]).toString('utf8');
  }

  /** Produces a non-sensitive hint such as `sk-...a4f9` or `****1234`. */
  mask(plaintext: string): string {
    const s = plaintext.trim();
    if (!s) return '****';
    if (s.length <= 6) return '****';
    const tail = s.slice(-4);
    if (s.length >= 12 && /^[A-Za-z0-9_-]{2,4}-/.test(s)) {
      return `${s.slice(0, 4)}...${tail}`;
    }
    return `****${tail}`;
  }

  /** Replaces any known secret strings inside text before storing prompts/reports/logs. */
  scrub(text: string, secrets: string[]): string {
    let out = text;
    for (const secret of secrets) {
      if (secret && secret.length >= 8) {
        out = out.split(secret).join('[REDACTED_SECRET]');
      }
    }
    return out;
  }
}
