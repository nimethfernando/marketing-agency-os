import { Body, Controller, Delete, Get, Module, Param, Patch, Post, Query } from '@nestjs/common';
import { AdminOnly, AuthUser, CurrentUser } from '../common/decorators';
import {
  AddCompanyMemberDto,
  CreateBusinessUnitDto,
  CreateCompanyDto,
  UpdateBusinessUnitDto,
  UpdateCompanyDto,
  UpdateCompanyMemberDto,
} from './companies.dto';
import { CompaniesService } from './companies.service';

@Controller('companies')
export class CompaniesController {
  constructor(private readonly companies: CompaniesService) {}

  @Get()
  list(@CurrentUser() user: AuthUser, @Query('includeArchived') includeArchived?: string) {
    return this.companies.list(user, includeArchived === 'true');
  }

  @AdminOnly()
  @Post()
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateCompanyDto) {
    return this.companies.create(user, dto);
  }

  @Get(':companyId')
  get(@CurrentUser() user: AuthUser, @Param('companyId') companyId: string) {
    return this.companies.get(user, companyId);
  }

  @Patch(':companyId')
  update(@CurrentUser() user: AuthUser, @Param('companyId') companyId: string, @Body() dto: UpdateCompanyDto) {
    return this.companies.update(user, companyId, dto);
  }

  @AdminOnly()
  @Delete(':companyId')
  remove(@CurrentUser() user: AuthUser, @Param('companyId') companyId: string) {
    return this.companies.remove(user, companyId);
  }

  @Get(':companyId/tree')
  tree(@CurrentUser() user: AuthUser, @Param('companyId') companyId: string) {
    return this.companies.tree(user, companyId);
  }

  @Get(':companyId/activity')
  activity(@CurrentUser() user: AuthUser, @Param('companyId') companyId: string) {
    return this.companies.activity(user, companyId);
  }

  // Business units
  @Get(':companyId/business-units')
  listBusinessUnits(@CurrentUser() user: AuthUser, @Param('companyId') companyId: string) {
    return this.companies.listBusinessUnits(user, companyId);
  }

  @Post(':companyId/business-units')
  createBusinessUnit(@CurrentUser() user: AuthUser, @Param('companyId') companyId: string, @Body() dto: CreateBusinessUnitDto) {
    return this.companies.createBusinessUnit(user, companyId, dto);
  }

  @Patch(':companyId/business-units/:buId')
  updateBusinessUnit(
    @CurrentUser() user: AuthUser,
    @Param('companyId') companyId: string,
    @Param('buId') buId: string,
    @Body() dto: UpdateBusinessUnitDto,
  ) {
    return this.companies.updateBusinessUnit(user, companyId, buId, dto);
  }

  @Delete(':companyId/business-units/:buId')
  removeBusinessUnit(@CurrentUser() user: AuthUser, @Param('companyId') companyId: string, @Param('buId') buId: string) {
    return this.companies.removeBusinessUnit(user, companyId, buId);
  }

  // Members
  @Get(':companyId/members')
  listMembers(@CurrentUser() user: AuthUser, @Param('companyId') companyId: string) {
    return this.companies.listMembers(user, companyId);
  }

  @Post(':companyId/members')
  addMember(@CurrentUser() user: AuthUser, @Param('companyId') companyId: string, @Body() dto: AddCompanyMemberDto) {
    return this.companies.addMember(user, companyId, dto);
  }

  @Patch(':companyId/members/:memberId')
  updateMember(
    @CurrentUser() user: AuthUser,
    @Param('companyId') companyId: string,
    @Param('memberId') memberId: string,
    @Body() dto: UpdateCompanyMemberDto,
  ) {
    return this.companies.updateMember(user, companyId, memberId, dto);
  }

  @Delete(':companyId/members/:memberId')
  removeMember(@CurrentUser() user: AuthUser, @Param('companyId') companyId: string, @Param('memberId') memberId: string) {
    return this.companies.removeMember(user, companyId, memberId);
  }
}

@Module({ controllers: [CompaniesController], providers: [CompaniesService] })
export class CompaniesModule {}
