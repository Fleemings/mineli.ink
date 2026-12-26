import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { ApiSuccessResponse, BookingSubmitResponse } from '../../api/openapi.types';
import { BookingSubmitPayload } from '../../../screens/booking/booking.model';

@Injectable({
  providedIn: 'root'
})
export class BookingService {
  private readonly http = inject(HttpClient);

  async submit(payload: BookingSubmitPayload): Promise<void> {
    const formData = new FormData();
    formData.append('name', payload.name);
    formData.append('email', payload.email);
    formData.append('placement', payload.placement);
    formData.append('approximateSize', payload.approximateSize);
    formData.append('likedWorkReason', payload.likedWorkReason);
    formData.append('availabilityYear', String(payload.availabilityYear));
    for (const month of payload.availabilityMonths) {
      formData.append('availabilityMonths', String(month));
    }
    for (const weekday of payload.availabilityWeekdays) {
      formData.append('availabilityWeekdays', String(weekday));
    }
    for (const dayPeriod of payload.availabilityDayPeriods) {
      formData.append('availabilityDayPeriods', dayPeriod);
    }

    for (const file of payload.referenceImages) {
      formData.append('referenceImages', file, file.name);
    }

    const [placementPhoto] = payload.placementPhoto;
    if (placementPhoto) {
      formData.append('placementPhoto', placementPhoto, placementPhoto.name);
    }

    await firstValueFrom(
      this.http.post<ApiSuccessResponse<BookingSubmitResponse>>(
        `${environment.apiUrl}/booking/submit`,
        formData
      )
    );
  }
}
