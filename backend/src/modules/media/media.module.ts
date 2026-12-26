import { Module } from '@nestjs/common';
import { CoreMediaModule } from '../../core/media/core-media.module';
import { MediaController } from './media.controller';

@Module({
  imports: [CoreMediaModule],
  controllers: [MediaController],
})
export class MediaModule {}
