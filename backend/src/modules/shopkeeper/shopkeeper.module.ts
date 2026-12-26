import { Module } from '@nestjs/common';
import { CoreAuthModule } from '../../core/auth/core-auth.module';
import { CoreFilesModule } from '../../core/files/core-files.module';
import { CoreStorageModule } from '../../core/storage/core-storage.module';
import { ShopkeeperAuthController } from './auth/shopkeeper-auth.controller';
import { ShopkeeperAuthService } from './auth/shopkeeper-auth.service';
import { ShopkeeperCatalogueController } from './catalogue/shopkeeper-catalogue.controller';
import { ShopkeeperCatalogueService } from './catalogue/shopkeeper-catalogue.service';
import { ShopkeeperOrdersController } from './orders/shopkeeper-orders.controller';
import { ShopkeeperOrdersService } from './orders/shopkeeper-orders.service';
import { ApprovedShopGuard } from './shop/guards/approved-shop.guard';
import { ShopkeeperDeliverySettingsController } from './shop/shopkeeper-delivery-settings.controller';
import { ShopkeeperShopController } from './shop/shopkeeper-shop.controller';
import { ShopkeeperShopService } from './shop/shopkeeper-shop.service';

@Module({
  imports: [CoreAuthModule, CoreFilesModule, CoreStorageModule],
  controllers: [
    ShopkeeperAuthController,
    ShopkeeperShopController,
    ShopkeeperDeliverySettingsController,
    ShopkeeperCatalogueController,
    ShopkeeperOrdersController,
  ],
  providers: [
    ShopkeeperAuthService,
    ShopkeeperShopService,
    ShopkeeperCatalogueService,
    ShopkeeperOrdersService,
    ApprovedShopGuard,
  ],
  exports: [ApprovedShopGuard],
})
export class ShopkeeperModule {}
