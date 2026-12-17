import { Controller, Get, Param, ParseUUIDPipe, Post, Query, Req, UseGuards } from '@nestjs/common'
import { AuthenticatedRequest, SessionGuard } from '../auth/session.guard'
import { ListNotificationsQueryDto } from './dto/list-notifications-query.dto'
import { ModerationService } from './moderation.service'

@Controller('notifications')
@UseGuards(SessionGuard)
export class NotificationsController {
  constructor(private readonly moderationService: ModerationService) {}

  @Get()
  list(@Query() query: ListNotificationsQueryDto, @Req() request: AuthenticatedRequest) {
    return this.moderationService.listMyNotifications(request.user!.id, Boolean(query.unreadOnly))
  }

  @Post(':notificationId/read')
  markRead(
    @Param('notificationId', new ParseUUIDPipe()) notificationId: string,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.moderationService.markNotificationRead(request.user!.id, notificationId)
  }
}
