import { Body, Controller, Delete, Get, Module, Param, Patch, Post, Query } from '@nestjs/common';
import { AuthUser, CurrentUser } from '../common/decorators';
import { AddTaskDependencyDto, CreateTaskDto, UpdateTaskDto } from './tasks.dto';
import { TasksService } from './tasks.service';

@Controller()
export class TasksController {
  constructor(private readonly tasks: TasksService) {}

  @Get('tasks')
  listAcross(
    @CurrentUser() user: AuthUser,
    @Query('mine') mine?: string,
    @Query('status') status?: string,
    @Query('companyId') companyId?: string,
    @Query('projectId') projectId?: string,
    @Query('overdue') overdue?: string,
    @Query('limit') limit?: string,
  ) {
    return this.tasks.listAcrossProjects(user, {
      mine: mine === 'true',
      status,
      companyId,
      projectId,
      overdue: overdue === 'true',
      limit: limit ? Number(limit) : undefined,
    });
  }

  @Get('projects/:projectId/tasks')
  list(
    @CurrentUser() user: AuthUser,
    @Param('projectId') projectId: string,
    @Query('status') status?: string,
    @Query('type') type?: string,
    @Query('priority') priority?: string,
    @Query('campaignId') campaignId?: string,
    @Query('offeringId') offeringId?: string,
    @Query('assigneeId') assigneeId?: string,
    @Query('overdue') overdue?: string,
  ) {
    return this.tasks.listForProject(user, projectId, {
      status,
      type,
      priority,
      campaignId,
      offeringId,
      assigneeId,
      overdue: overdue === 'true',
    });
  }

  @Post('projects/:projectId/tasks')
  create(@CurrentUser() user: AuthUser, @Param('projectId') projectId: string, @Body() dto: CreateTaskDto) {
    return this.tasks.create(user, projectId, dto);
  }

  @Patch('projects/:projectId/tasks/:taskId')
  update(
    @CurrentUser() user: AuthUser,
    @Param('projectId') projectId: string,
    @Param('taskId') taskId: string,
    @Body() dto: UpdateTaskDto,
  ) {
    return this.tasks.update(user, projectId, taskId, dto);
  }

  @Delete('projects/:projectId/tasks/:taskId')
  remove(@CurrentUser() user: AuthUser, @Param('projectId') projectId: string, @Param('taskId') taskId: string) {
    return this.tasks.remove(user, projectId, taskId);
  }

  @Post('projects/:projectId/tasks/:taskId/dependencies')
  addDependency(
    @CurrentUser() user: AuthUser,
    @Param('projectId') projectId: string,
    @Param('taskId') taskId: string,
    @Body() dto: AddTaskDependencyDto,
  ) {
    return this.tasks.addDependency(user, projectId, taskId, dto.dependsOnTaskId);
  }

  @Delete('projects/:projectId/tasks/:taskId/dependencies/:depTaskId')
  removeDependency(
    @CurrentUser() user: AuthUser,
    @Param('projectId') projectId: string,
    @Param('taskId') taskId: string,
    @Param('depTaskId') depTaskId: string,
  ) {
    return this.tasks.removeDependency(user, projectId, taskId, depTaskId);
  }
}

@Module({ controllers: [TasksController], providers: [TasksService] })
export class TasksModule {}
