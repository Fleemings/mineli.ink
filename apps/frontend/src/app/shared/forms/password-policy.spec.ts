import { isValidNewPassword } from './password-policy';

describe('new password policy', () => {
  it.each([
    ['Abcdefg1!!😀', false],
    ['Abcdefgh1!!😀', true],
    ['abcdefghij1!', false],
    ['ABCDEFGHIJ1!', true],
    ['Abcdefghijk!', false],
    ['Ábcdefghij12', false],
    ['Abcdefghij1 ', false],
    ['Ábcdefghij١!', true]
  ])('validates %s', (password, valid) => {
    expect(isValidNewPassword(password)).toBe(valid);
  });
});
