import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common'
import { FileInterceptor } from '@nestjs/platform-express'
import { AuthenticatedRequest, SessionGuard } from '../auth/session.guard'
import {
  MAX_VERIFICATION_FILE_BYTES,
  UploadedVerificationFile,
} from '../storage/private-file-storage.port'
import { SubmitDocumentDto } from './dto/submit-document.dto'
import { VerificationService } from './verification.service'

@Controller('suppliers/:supplierId/verification')
@UseGuards(SessionGuard)
export class SupplierVerificationController {
  constructor(private readonly verificationService: VerificationService) {}

  @Get()
  getStatus(
    @Param('supplierId', new ParseUUIDPipe()) supplierId: string,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.verificationService.getSupplierVerification(request.user!.id, supplierId)
  }

  @Post('documents')
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: MAX_VERIFICATION_FILE_BYTES, files: 1 },
    }),
  )
  submitDocument(
    @Param('supplierId', new ParseUUIDPipe()) supplierId: string,
    @UploadedFile() file: UploadedVerificationFile | undefined,
    @Body() dto: SubmitDocumentDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.verificationService.submitDocument(request.user!.id, supplierId, file, dto)
  }
}
