import { Module } from '@nestjs/common';
import { CsvImporterService } from './csv-importer.service';

@Module({
  providers: [CsvImporterService],
  exports: [CsvImporterService],
})
export class CoreCatalogueModule {}
