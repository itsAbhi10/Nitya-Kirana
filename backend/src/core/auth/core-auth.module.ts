import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { AppEnv } from '../../config/env.schema';
import { AuthSessionService } from './auth-session.service';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { RolesGuard } from './guards/roles.guard';
import { NoopOtpVerifier, OTP_VERIFIER } from './interfaces/otp-verifier.interface';
import { PasswordService } from './password.service';
import { JwtStrategy } from './strategies/jwt.strategy';
import { parseTtlToSeconds, TokenService } from './token.service';

@Module({
  imports: [
    PassportModule.register({ defaultStrategy: 'jwt' }),
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (configService: ConfigService<AppEnv, true>) => ({
        secret: configService.get('JWT_ACCESS_SECRET', { infer: true }),
        signOptions: {
          expiresIn: parseTtlToSeconds(configService.get('JWT_ACCESS_TTL', { infer: true })),
        },
      }),
    }),
  ],
  providers: [
    AuthSessionService,
    PasswordService,
    TokenService,
    JwtStrategy,
    JwtAuthGuard,
    RolesGuard,
    {
      provide: OTP_VERIFIER,
      useClass: NoopOtpVerifier,
    },
  ],
  exports: [
    AuthSessionService,
    PasswordService,
    TokenService,
    JwtAuthGuard,
    RolesGuard,
    OTP_VERIFIER,
    PassportModule,
    JwtModule,
  ],
})
export class CoreAuthModule {}
