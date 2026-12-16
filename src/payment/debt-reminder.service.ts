import {
  Injectable,
  Logger,
  OnApplicationBootstrap,
  OnModuleDestroy,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Op } from 'sequelize';
import { Group } from 'src/group/models/group.model';
import { SmsService } from 'src/sms/sms.service';
import { Student } from 'src/student/models/student.model';
import { Payment } from './models/payment.model';
import { PaymentPromise } from './models/payment-promise.model';
import { calcRemainingDebt, tashkentNow } from './payment-debt.util';

const CHECK_INTERVAL_MS = 10 * 60 * 1000;
const SMS_HOUR_START = 9;
const SMS_HOUR_END = 20;
const MAX_ATTEMPTS = 3;

@Injectable()
export class DebtReminderService
  implements OnApplicationBootstrap, OnModuleDestroy
{
  private readonly logger = new Logger(DebtReminderService.name);
  private timer: NodeJS.Timeout;
  private running = false;

  constructor(
    @InjectModel(PaymentPromise) private repoPromise: typeof PaymentPromise,
    @InjectModel(Payment) private repoPayment: typeof Payment,
    private readonly smsService: SmsService,
  ) {}

  onApplicationBootstrap() {
    this.timer = setInterval(() => this.tick(), CHECK_INTERVAL_MS);
    this.tick();
  }

  onModuleDestroy() {
    clearInterval(this.timer);
  }

  private async tick() {
    if (this.running) return;
    this.running = true;
    try {
      await this.sendDueReminders();
    } catch (err) {
      this.logger.error(`Qarz eslatmasida xatolik: ${err.message}`);
    } finally {
      this.running = false;
    }
  }

  async sendDueReminders(now = new Date()): Promise<void> {
    const { date, hour } = tashkentNow(now);
    if (hour < SMS_HOUR_START || hour >= SMS_HOUR_END) return;

    const promises = await this.repoPromise.findAll({
      where: { status: 'pending', due_date: date },
      include: [{ model: Student }, { model: Group }],
      order: [['id', 'ASC']],
    });
    if (!promises.length) return;

    let token: string;

    for (const promise of promises) {
      const payments = await this.repoPayment.findAll({
        where: {
          student_id: promise.student_id,
          group_id: promise.group_id,
          year: promise.year,
          month: promise.month,
          status: { [Op.ne]: 'delete' },
        },
      });
      const debt = calcRemainingDebt(promise.group.price, payments);

      if (debt <= 0) {
        await promise.update({ status: 'closed' });
        continue;
      }

      // Token olinmasa urinish hisoblanmaydi, keyingi tekshiruvda qaytariladi
      token ??= await this.smsService.getEskizToken();

      // Bir nechta server ishlayotgan bo'lsa ham SMS faqat bir marta ketadi
      const [claimed] = await this.repoPromise.update(
        { status: 'sending' },
        { where: { id: promise.id, status: 'pending' } },
      );
      if (!claimed) continue;
      // Xotiradagi holat bazadagi 'sending' bilan mos bo'lsin, aks holda
      // pastda 'pending'ga qaytarish o'zgarish deb hisoblanmaydi
      await promise.reload();

      try {
        await this.smsService.sendDebtReminder(promise.student, debt, token);
        await promise.update({ status: 'sent', sent_at: new Date() });
        this.logger.log(`Qarz SMS yuborildi: student ${promise.student_id}`);
      } catch (err) {
        const attempts = promise.attempts + 1;
        await promise.update({
          attempts,
          status: attempts >= MAX_ATTEMPTS ? 'failed' : 'pending',
        });
        this.logger.error(
          `Qarz SMS ketmadi (student ${promise.student_id}, urinish ${attempts}): ${err.message}`,
        );
      }
    }
  }
}
