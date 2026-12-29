import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { AccessModule } from './access/access.module';
import { AiModule } from './ai/ai.module';
import { AuditModule } from './audit/audit.module';
import { AuditsModule } from './audits/audits.module';
import { AuthModule } from './auth/auth.module';
import { JwtAuthGuard } from './auth/jwt-auth.guard';
import { BudgetsModule } from './budgets/budgets.module';
import { CampaignsModule } from './campaigns/campaigns.module';
import { CompaniesModule } from './companies/companies.module';
import { ConnectorsModule } from './connectors/connectors.module';
import { validateEnv } from './config/env';
import { DashboardModule } from './dashboard/dashboard.module';
import { DiscoveryModule } from './discovery/discovery.module';
import { HealthController } from './health.controller';
import { IntelligenceModule } from './intelligence/intelligence.module';
import { MetaModule } from './meta/meta.module';
import { OfferingsModule } from './offerings/offerings.module';
import { PrismaModule } from './prisma/prisma.module';
import { ProjectsModule } from './projects/projects.module';
import { RoadmapModule } from './roadmap/roadmap.module';
import { SecurityModule } from './security/security.module';
import { StrategyModule } from './strategy/strategy.module';
import { TasksModule } from './tasks/tasks.module';
import { UsersModule } from './users/users.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validate: validateEnv }),
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 300 }]),
    JwtModule.registerAsync({
      global: true,
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: config.getOrThrow<string>('JWT_SECRET'),
        signOptions: { expiresIn: Number(config.get('JWT_TTL_SECONDS') ?? 43200) },
      }),
    }),
    PrismaModule,
    AccessModule,
    AuditModule,
    SecurityModule,
    AuthModule,
    UsersModule,
    MetaModule,
    CompaniesModule,
    ProjectsModule,
    OfferingsModule,
    CampaignsModule,
    TasksModule,
    DiscoveryModule,
    IntelligenceModule,
    AuditsModule,
    StrategyModule,
    RoadmapModule,
    BudgetsModule,
    AiModule,
    ConnectorsModule,
    DashboardModule,
  ],
  controllers: [HealthController],
  providers: [
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: JwtAuthGuard },
  ],
})
export class AppModule {}
