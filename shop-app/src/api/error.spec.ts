import { ApiError, mapRegisterErrorToStep } from './error';

describe('Error-code to registration step/field mapping', () => {
  it('maps duplicate phone, FSSAI, Shop Act, and file errors to the right step and field', () => {
    expect(
      mapRegisterErrorToStep(
        new ApiError({ status: 409, code: 'PHONE_ALREADY_REGISTERED', message: 'dup' }),
      ),
    ).toMatchObject({ step: 1, field: 'phone' });

    expect(
      mapRegisterErrorToStep(
        new ApiError({ status: 409, code: 'FSSAI_ALREADY_REGISTERED', message: 'dup' }),
      ),
    ).toMatchObject({ step: 3, field: 'fssaiNumber' });

    expect(
      mapRegisterErrorToStep(
        new ApiError({ status: 409, code: 'SHOP_ACT_ALREADY_REGISTERED', message: 'dup' }),
      ),
    ).toMatchObject({ step: 3, field: 'shopActLicenceNumber' });

    expect(
      mapRegisterErrorToStep(
        new ApiError({ status: 415, code: 'UNSUPPORTED_FILE_TYPE', message: 'bad file' }),
      ),
    ).toMatchObject({ step: 4, field: 'documents' });

    expect(
      mapRegisterErrorToStep(
        new ApiError({
          status: 400,
          code: 'VALIDATION_ERROR',
          message: 'Validation failed',
          details: ['pincode must be exactly 6 digits'],
        }),
      ),
    ).toMatchObject({ step: 2, field: 'pincode' });
  });
});
