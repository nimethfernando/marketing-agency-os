import { Body, Controller, Delete, Get, Module, Param, Patch, Post, Put, Query } from '@nestjs/common';
import { AuthUser, CurrentUser } from '../common/decorators';
import { CreateProjectDto, ProjectTeamMemberDto, SaveIntakeDto, UpdateProjectDto, UpdateProjectMemberDto } from './projects.dto';
import { ProjectsService } from './projects.service';

@Controller()
export class ProjectsController {
  constructor(private readonly projects: ProjectsService) {}

  // Company-scoped
  @Get('companies/:companyId/projects')
  list(
    @CurrentUser() user: AuthUser,
    @Param('companyId') companyId: string,
    @Query('businessUnitId') businessUnitId?: string,
    @Query('status') status?: string,
    @Query('sector') sector?: string,
  ) {
    return this.projects.listForCompany(user, companyId, { businessUnitId, status, sector });
  }

  @Post('companies/:companyId/projects')
  create(@CurrentUser() user: AuthUser, @Param('companyId') companyId: string, @Body() dto: CreateProjectDto) {
    return this.projects.create(user, companyId, dto);
  }

  // Project-scoped
  @Get('projects/:projectId')
  get(@CurrentUser() user: AuthUser, @Param('projectId') projectId: string) {
    return this.projects.get(user, projectId);
  }

  @Patch('projects/:projectId')
  update(@CurrentUser() user: AuthUser, @Param('projectId') projectId: string, @Body() dto: UpdateProjectDto) {
    return this.projects.update(user, projectId, dto);
  }

  @Delete('projects/:projectId')
  remove(@CurrentUser() user: AuthUser, @Param('projectId') projectId: string) {
    return this.projects.remove(user, projectId);
  }

  @Get('projects/:projectId/intake')
  getIntake(@CurrentUser() user: AuthUser, @Param('projectId') projectId: string) {
    return this.projects.getIntake(user, projectId);
  }

  @Put('projects/:projectId/intake')
  saveIntake(@CurrentUser() user: AuthUser, @Param('projectId') projectId: string, @Body() dto: SaveIntakeDto) {
    return this.projects.saveIntake(user, projectId, dto.answers, dto.meta);
  }

  @Get('projects/:projectId/activity')
  activity(@CurrentUser() user: AuthUser, @Param('projectId') projectId: string) {
    return this.projects.activity(user, projectId);
  }

  @Get('projects/:projectId/members')
  listMembers(@CurrentUser() user: AuthUser, @Param('projectId') projectId: string) {
    return this.projects.listMembers(user, projectId);
  }

  @Post('projects/:projectId/members')
  addMember(@CurrentUser() user: AuthUser, @Param('projectId') projectId: string, @Body() dto: ProjectTeamMemberDto) {
    return this.projects.addMember(user, projectId, dto);
  }

  @Patch('projects/:projectId/members/:memberId')
  updateMember(
    @CurrentUser() user: AuthUser,
    @Param('projectId') projectId: string,
    @Param('memberId') memberId: string,
    @Body() dto: UpdateProjectMemberDto,
  ) {
    return this.projects.updateMember(user, projectId, memberId, dto);
  }

  @Delete('projects/:projectId/members/:memberId')
  removeMember(@CurrentUser() user: AuthUser, @Param('projectId') projectId: string, @Param('memberId') memberId: string) {
    return this.projects.removeMember(user, projectId, memberId);
  }
}

@Module({ controllers: [ProjectsController], providers: [ProjectsService] })
export class ProjectsModule {}
