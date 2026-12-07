import * as v from 'valibot';

export const challengeResponseSchema = v.object({
  challenge: v.pipe(v.string(), v.nonEmpty()),
});

// The response also carries a `refreshToken`, which this host does not read.
export const tokenResponseSchema = v.object({
  token: v.pipe(v.string(), v.nonEmpty()),
});

export const turnCredentialsSchema = v.object({
  servers: v.pipe(v.array(v.string()), v.minLength(1)),
  username: v.string(),
  password: v.string(),
  ttl: v.pipe(v.number(), v.integer(), v.minValue(1)),
});

export type TurnCredentials = v.InferOutput<typeof turnCredentialsSchema>;
