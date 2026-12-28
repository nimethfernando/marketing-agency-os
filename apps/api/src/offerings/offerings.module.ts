import { Body, Controller, Delete, Get, Module, Param, Patch, Post } from '@nestjs/common';
import { AuthUser, CurrentUser } from '../common/decorators';
import { CreateOfferingDto, UpdateOfferingDto } from './offerings.dto';
import { OfferingsService } from './offerings.service';

@Controller('projects/:projectId/offerings')
export class OfferingsController {
  constructor(private readonly offerings: OfferingsService) {}

  @Get()
  list(@CurrentUser() user: AuthUser, @Param('projectId') projectId: string) {
    return this.offerings.list(user, projectId);
  }

  @Post()
  create(@CurrentUser() user: AuthUser, @Param('projectId') projectId: string, @Body() dto: CreateOfferingDto) {
    return this.offerings.create(user, projectId, dto);
  }

  @Get(':offeringId')
  get(
    @CurrentUser() user: AuthUser,
    @Param('projectId') projectId: string,
    @Param('offeringId') offeringId: string,
  ) {
    return this.offerings.get(user, projectId, offeringId);
  }

  @Patch(':offeringId')
  update(
    @CurrentUser() user: AuthUser,
    @Param('projectId') projectId: string,
    @Param('offeringId') offeringId: string,
    @Body() dto: UpdateOfferingDto,
  ) {
    return this.offerings.update(user, projectId, offeringId, dto);
  }

  @Delete(':offeringId')
  remove(
    @CurrentUser() user: AuthUser,
    @Param('projectId') projectId: string,
    @Param('offeringId') offeringId: string,
  ) {
    return this.offerings.remove(user, projectId, offeringId);
  }
}

@Module({ controllers: [OfferingsController], providers: [OfferingsService] })
export class OfferingsModule {}
