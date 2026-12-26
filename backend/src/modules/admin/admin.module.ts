import { Module } from '@nestjs/common';
import { CoreAuthModule } from '../../core/auth/core-auth.module';
import { CoreCatalogueModule } from '../../core/catalogue/core-catalogue.module';
import { CoreMediaModule } from '../../core/media/core-media.module';
import { CoreStorageModule } from '../../core/storage/core-storage.module';
import { AdminAuthController } from './auth/admin-auth.controller';
import { AdminAuthService } from './auth/admin-auth.service';
import { AdminCatalogueController } from './catalogue/admin-catalogue.controller';
import { AdminCatalogueService } from './catalogue/admin-catalogue.service';
import { AdminCustomersController } from './customers/admin-customers.controller';
import { AdminCustomersService } from './customers/admin-customers.service';
import { AdminDashboardController } from './dashboard/admin-dashboard.controller';
import { AdminDashboardService } from './dashboard/admin-dashboard.service';
import { AdminOrdersController, AdminOrdersService } from './orders/admin-orders.controller';
import { AdminShopReviewController } from './shop-review/admin-shop-review.controller';
import { AdminShopReviewService } from './shop-review/admin-shop-review.service';

@Module({
  imports: [CoreAuthModule, CoreStorageModule, CoreCatalogueModule, CoreMediaModule],
  controllers: [
    AdminAuthController,
    AdminDashboardController,
    AdminCustomersController,
    AdminShopReviewController,
    AdminCatalogueController,
    AdminOrdersController,
  ],
  providers: [
    AdminAuthService,
    AdminDashboardService,
    AdminCustomersService,
    AdminShopReviewService,
    AdminCatalogueService,
    AdminOrdersService,
  ],
})
export class AdminModule {}
