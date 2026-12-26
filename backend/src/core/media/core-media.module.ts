import { Module } from '@nestjs/common';
import { CoreStorageModule } from '../storage/core-storage.module';
import { ProductImageService } from './product-image.service';

@Module({
  imports: [CoreStorageModule],
  providers: [ProductImageService],
  exports: [ProductImageService],
})
export class CoreMediaModule {}
