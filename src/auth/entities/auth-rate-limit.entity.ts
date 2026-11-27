import { Column, Entity, PrimaryColumn } from 'typeorm';

@Entity('auth_rate_limits')
export class AuthRateLimit {
  @PrimaryColumn({ name: 'key_hash', type: 'char', length: 64 })
  keyHash!: string;

  @Column({ name: 'window_started_at', type: 'timestamptz' })
  windowStartedAt!: Date;

  @Column({ name: 'request_count', type: 'integer' })
  requestCount!: number;
}
