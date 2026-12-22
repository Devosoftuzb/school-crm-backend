import { Module } from '@nestjs/common';
import { PaymentService } from './payment.service';
import { PaymentController } from './payment.controller';
import { SequelizeModule } from '@nestjs/sequelize';
import { Payment } from './models/payment.model';
import { Student } from 'src/student/models/student.model';
import { JwtModule } from '@nestjs/jwt';
import { Group } from 'src/group/models/group.model';
import { Employee } from 'src/employee/models/employee.model';
import { StatisticService } from 'src/statistic/statistic.service';
import { StatisticModule } from 'src/statistic/statistic.module';
import { SmsModule } from 'src/sms/sms.module';
import { StudentGroup } from 'src/student_group/models/student_group.model';
import { PaymentPromise } from './models/payment-promise.model';
import { DebtReminderService } from './debt-reminder.service';
import { DebtorReportService } from './debtor-report.service';

@Module({
  imports: [
    SequelizeModule.forFeature([
      Payment,
      PaymentPromise,
      Student,
      Group,
      Employee,
      StudentGroup,
    ]),
    JwtModule,
    StatisticModule,
    SmsModule,
  ],
  controllers: [PaymentController],
  providers: [PaymentService, DebtReminderService, DebtorReportService],
})
export class PaymentModule {}
