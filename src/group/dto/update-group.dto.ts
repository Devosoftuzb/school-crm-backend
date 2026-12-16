import { ApiProperty, PartialType } from '@nestjs/swagger';
import { IsIn, IsOptional } from 'class-validator';
import { CreateGroupDto } from './create-group.dto';

export class UpdateGroupDto extends PartialType(CreateGroupDto) {
  @ApiProperty({
    required: false,
    enum: ['equal', 'all'],
    description:
      "equal: faqat narxi guruh narxiga teng o'quvchilarga, all: individual narxlilarga ham",
  })
  @IsOptional()
  @IsIn(['equal', 'all'])
  price_mode?: 'equal' | 'all';
}
