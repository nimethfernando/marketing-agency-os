import { Body, Controller, Delete, Get, Global, Module, Param, Patch, Post } from '@nestjs/common';
import { AdminOnly, AuthUser, CurrentUser } from '../common/decorators';
import { CreateCredentialDto, CredentialsService, UpdateCredentialDto } from './credentials.service';
import { CryptoService } from './crypto.service';

@Controller('credentials')
export class CredentialsController {
  constructor(private readonly credentials: CredentialsService) {}

  @AdminOnly()
  @Get('agency')
  listAgency() {
    return this.credentials.listAgency();
  }

  @AdminOnly()
  @Post('agency')
  createAgency(@CurrentUser() user: AuthUser, @Body() dto: CreateCredentialDto) {
    return this.credentials.createAgency(user, dto);
  }

  @AdminOnly()
  @Patch('agency/:id')
  updateAgency(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() dto: UpdateCredentialDto) {
    return this.credentials.updateAgency(user, id, dto);
  }

  @AdminOnly()
  @Delete('agency/:id')
  removeAgency(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.credentials.removeAgency(user, id);
  }

  @Get('companies/:companyId')
  listCompany(@CurrentUser() user: AuthUser, @Param('companyId') companyId: string) {
    return this.credentials.listCompany(user, companyId);
  }

  @Post('companies/:companyId')
  createCompany(@CurrentUser() user: AuthUser, @Param('companyId') companyId: string, @Body() dto: CreateCredentialDto) {
    return this.credentials.createCompany(user, companyId, dto);
  }

  @Delete('companies/:companyId/:id')
  removeCompany(@CurrentUser() user: AuthUser, @Param('companyId') companyId: string, @Param('id') id: string) {
    return this.credentials.removeCompany(user, companyId, id);
  }

  @Get('projects/:projectId')
  listProject(@CurrentUser() user: AuthUser, @Param('projectId') projectId: string) {
    return this.credentials.listProject(user, projectId);
  }

  @Post('projects/:projectId')
  createProject(@CurrentUser() user: AuthUser, @Param('projectId') projectId: string, @Body() dto: CreateCredentialDto) {
    return this.credentials.createProject(user, projectId, dto);
  }

  @Patch('projects/:projectId/:id')
  updateProject(
    @CurrentUser() user: AuthUser,
    @Param('projectId') projectId: string,
    @Param('id') id: string,
    @Body() dto: UpdateCredentialDto,
  ) {
    return this.credentials.updateProject(user, projectId, id, dto);
  }

  @Delete('projects/:projectId/:id')
  removeProject(@CurrentUser() user: AuthUser, @Param('projectId') projectId: string, @Param('id') id: string) {
    return this.credentials.removeProject(user, projectId, id);
  }
}

@Global()
@Module({
  controllers: [CredentialsController],
  providers: [CryptoService, CredentialsService],
  exports: [CryptoService, CredentialsService],
})
export class SecurityModule {}
