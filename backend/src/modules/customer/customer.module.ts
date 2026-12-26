import { Module } from '@nestjs/common';
import { CoreAuthModule } from '../../core/auth/core-auth.module';
import { CustomerAuthController } from './auth/customer-auth.controller';
import { CustomerAuthService } from './auth/customer-auth.service';
import { CustomerBrowsingController } from './browsing/customer-browsing.controller';
import { CustomerBrowsingService } from './browsing/customer-browsing.service';
import { CustomerDashboardController } from './dashboard/customer-dashboard.controller';
import { CustomerDashboardService } from './dashboard/customer-dashboard.service';
import { CustomerOrdersController } from './orders/customer-orders.controller';
import { CustomerOrdersService } from './orders/customer-orders.service';
import { CustomerProfileController } from './profile/customer-profile.controller';
import { CustomerProfileService } from './profile/customer-profile.service';

@Module({
  imports: [CoreAuthModule],
  controllers: [
    CustomerAuthController,
    CustomerProfileController,
    CustomerDashboardController,
    CustomerBrowsingController,
    CustomerOrdersController,
  ],
  providers: [
    CustomerAuthService,
    CustomerProfileService,
    CustomerDashboardService,
    CustomerBrowsingService,
    CustomerOrdersService,
  ],
})
export class CustomerModule {}
