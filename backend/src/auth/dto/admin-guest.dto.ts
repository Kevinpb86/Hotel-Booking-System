import { IsInt, IsOptional, IsString, Min } from 'class-validator';

export class UpdateGuestNotesDto {
  @IsString()
  notes!: string;
}

export class CreateExtraChargeDto {
  @IsString()
  date!: string;

  @IsString()
  description!: string;

  @IsString()
  category!: string;

  @IsInt()
  @Min(1)
  amount!: number;
}

export class CreateConciergeRequestDto {
  @IsString()
  title!: string;

  @IsOptional()
  @IsString()
  detail?: string;
}
