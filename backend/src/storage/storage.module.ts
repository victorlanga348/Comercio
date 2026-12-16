import { Module } from '@nestjs/common'
import { LocalPrivateFileStorageAdapter } from './local-private-file-storage.adapter'
import { PRIVATE_FILE_STORAGE } from './private-file-storage.port'

@Module({
  providers: [
    {
      provide: PRIVATE_FILE_STORAGE,
      useFactory: () => new LocalPrivateFileStorageAdapter(),
    },
  ],
  exports: [PRIVATE_FILE_STORAGE],
})
export class StorageModule {}
