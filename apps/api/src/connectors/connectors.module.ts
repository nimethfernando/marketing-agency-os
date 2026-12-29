import { Body, Controller, Delete, Get, Module, Param, Patch, Post } from '@nestjs/common';
import { AiModule } from '../ai/ai.module';
import { AuditsModule } from '../audits/audits.module';
import { AuthUser, CurrentUser } from '../common/decorators';
import {
  BookStudioActionDto,
  CreateWebsiteConnectionDto,
  PublishToWebsiteDto,
  UpdateWebsiteConnectionDto,
  VerifyLinksDto,
} from './connectors.dto';
import { ConnectorsService } from './connectors.service';

@Controller()
export class ConnectorsController {
  constructor(private readonly connectors: ConnectorsService) {}

  @Get('connectors/presets')
  presets() {
    return this.connectors.presets();
  }

  @Get('connectors')
  listAccessible(@CurrentUser() user: AuthUser) {
    return this.connectors.listAccessibleConnections(user);
  }

  @Get('projects/:projectId/connectors')
  listForProject(@CurrentUser() user: AuthUser, @Param('projectId') projectId: string) {
    return this.connectors.listForProject(user, projectId);
  }

  @Post('projects/:projectId/connectors')
  create(
    @CurrentUser() user: AuthUser,
    @Param('projectId') projectId: string,
    @Body() dto: CreateWebsiteConnectionDto,
  ) {
    return this.connectors.create(user, projectId, dto);
  }

  @Patch('projects/:projectId/connectors/:id')
  update(
    @CurrentUser() user: AuthUser,
    @Param('projectId') projectId: string,
    @Param('id') id: string,
    @Body() dto: UpdateWebsiteConnectionDto,
  ) {
    return this.connectors.update(user, projectId, id, dto);
  }

  @Delete('projects/:projectId/connectors/:id')
  remove(@CurrentUser() user: AuthUser, @Param('projectId') projectId: string, @Param('id') id: string) {
    return this.connectors.remove(user, projectId, id);
  }

  @Post('projects/:projectId/connectors/:id/test')
  test(@CurrentUser() user: AuthUser, @Param('projectId') projectId: string, @Param('id') id: string) {
    return this.connectors.testConnection(user, projectId, id);
  }

  @Post('projects/:projectId/connectors/:id/sync-content')
  syncContent(@CurrentUser() user: AuthUser, @Param('projectId') projectId: string, @Param('id') id: string) {
    return this.connectors.syncContent(user, projectId, id);
  }

  @Post('projects/:projectId/connectors/:id/verify-links')
  verifyLinks(
    @CurrentUser() user: AuthUser,
    @Param('projectId') projectId: string,
    @Param('id') id: string,
    @Body() dto: VerifyLinksDto,
  ) {
    return this.connectors.verifyLinks(user, projectId, id, dto);
  }

  @Post('projects/:projectId/connectors/:id/publish-blog')
  publishBlog(
    @CurrentUser() user: AuthUser,
    @Param('projectId') projectId: string,
    @Param('id') id: string,
    @Body() dto: PublishToWebsiteDto,
  ) {
    return this.connectors.publishBlog(user, projectId, id, dto);
  }

  @Post('projects/:projectId/connectors/:id/book-studio')
  bookStudio(
    @CurrentUser() user: AuthUser,
    @Param('projectId') projectId: string,
    @Param('id') id: string,
    @Body() dto: BookStudioActionDto,
  ) {
    return this.connectors.runBookStudio(user, projectId, id, dto);
  }
}

@Module({
  imports: [AiModule, AuditsModule],
  controllers: [ConnectorsController],
  providers: [ConnectorsService],
  exports: [ConnectorsService],
})
export class ConnectorsModule {}
