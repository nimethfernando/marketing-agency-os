import { Body, Controller, Delete, Get, Module, Param, Patch, Post, Query } from '@nestjs/common';
import { AdminOnly, AuthUser, CurrentUser } from '../common/decorators';
import { CreateAiProviderDto, CreatePromptTemplateDto, RunAiTaskDto, UpdateAiProviderDto } from './ai.dto';
import { AiService } from './ai.service';

@Controller('ai')
export class AiController {
  constructor(private readonly ai: AiService) {}

  @Get('providers')
  listProviders(@CurrentUser() user: AuthUser) {
    return this.ai.listProviders(user);
  }

  @AdminOnly()
  @Post('providers')
  createProvider(@CurrentUser() user: AuthUser, @Body() dto: CreateAiProviderDto) {
    return this.ai.createProvider(user, dto);
  }

  @AdminOnly()
  @Patch('providers/:id')
  updateProvider(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() dto: UpdateAiProviderDto) {
    return this.ai.updateProvider(user, id, dto);
  }

  @AdminOnly()
  @Delete('providers/:id')
  removeProvider(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.ai.removeProvider(user, id);
  }

  @AdminOnly()
  @Post('providers/:id/test')
  testProvider(@Param('id') id: string) {
    return this.ai.testProvider(id);
  }

  @Get('prompts')
  listPrompts(@CurrentUser() user: AuthUser, @Query('projectId') projectId?: string) {
    return this.ai.listPrompts(user, projectId);
  }

  @Post('prompts')
  createPrompt(@CurrentUser() user: AuthUser, @Body() dto: CreatePromptTemplateDto) {
    return this.ai.createPrompt(user, dto);
  }

  @Delete('prompts/:id')
  removePrompt(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.ai.removePrompt(user, id);
  }

  @Get('runs')
  listRuns(@CurrentUser() user: AuthUser, @Query('projectId') projectId?: string) {
    return this.ai.listRuns(user, projectId);
  }

  @Post('run')
  run(@CurrentUser() user: AuthUser, @Body() dto: RunAiTaskDto) {
    return this.ai.run(user, dto);
  }
}

@Module({ controllers: [AiController], providers: [AiService], exports: [AiService] })
export class AiModule {}
