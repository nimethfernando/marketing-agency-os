import { Body, Controller, Delete, Get, Module, Param, Patch, Post } from '@nestjs/common';
import { AuthUser, CurrentUser } from '../common/decorators';
import {
  CreateChecklistItemDto,
  CreateDiscoveryEntryDto,
  PromoteDiscoveryEntryDto,
  UpdateChecklistItemDto,
  UpdateDiscoveryEntryDto,
} from './discovery.dto';
import { DiscoveryService } from './discovery.service';

@Controller('projects/:projectId/discovery')
export class DiscoveryController {
  constructor(private readonly discovery: DiscoveryService) {}

  @Get()
  overview(@CurrentUser() user: AuthUser, @Param('projectId') projectId: string) {
    return this.discovery.overview(user, projectId);
  }

  @Post('entries')
  createEntry(
    @CurrentUser() user: AuthUser,
    @Param('projectId') projectId: string,
    @Body() dto: CreateDiscoveryEntryDto,
  ) {
    return this.discovery.createEntry(user, projectId, dto);
  }

  @Patch('entries/:entryId')
  updateEntry(
    @CurrentUser() user: AuthUser,
    @Param('projectId') projectId: string,
    @Param('entryId') entryId: string,
    @Body() dto: UpdateDiscoveryEntryDto,
  ) {
    return this.discovery.updateEntry(user, projectId, entryId, dto);
  }

  @Post('entries/:entryId/promote')
  promoteEntry(
    @CurrentUser() user: AuthUser,
    @Param('projectId') projectId: string,
    @Param('entryId') entryId: string,
    @Body() dto: PromoteDiscoveryEntryDto,
  ) {
    return this.discovery.promoteEntry(user, projectId, entryId, dto);
  }

  @Delete('entries/:entryId')
  deleteEntry(
    @CurrentUser() user: AuthUser,
    @Param('projectId') projectId: string,
    @Param('entryId') entryId: string,
  ) {
    return this.discovery.deleteEntry(user, projectId, entryId);
  }

  @Post('checklist/sync')
  syncChecklist(@CurrentUser() user: AuthUser, @Param('projectId') projectId: string) {
    return this.discovery.syncChecklist(user, projectId);
  }

  @Post('checklist')
  createChecklistItem(
    @CurrentUser() user: AuthUser,
    @Param('projectId') projectId: string,
    @Body() dto: CreateChecklistItemDto,
  ) {
    return this.discovery.createChecklistItem(user, projectId, dto);
  }

  @Patch('checklist/:itemId')
  updateChecklistItem(
    @CurrentUser() user: AuthUser,
    @Param('projectId') projectId: string,
    @Param('itemId') itemId: string,
    @Body() dto: UpdateChecklistItemDto,
  ) {
    return this.discovery.updateChecklistItem(user, projectId, itemId, dto);
  }

  @Delete('checklist/:itemId')
  deleteChecklistItem(
    @CurrentUser() user: AuthUser,
    @Param('projectId') projectId: string,
    @Param('itemId') itemId: string,
  ) {
    return this.discovery.deleteChecklistItem(user, projectId, itemId);
  }

  @Post('checklist/:itemId/create-task')
  createTaskFromChecklistItem(
    @CurrentUser() user: AuthUser,
    @Param('projectId') projectId: string,
    @Param('itemId') itemId: string,
  ) {
    return this.discovery.createTaskFromChecklistItem(user, projectId, itemId);
  }
}

@Module({ controllers: [DiscoveryController], providers: [DiscoveryService] })
export class DiscoveryModule {}
