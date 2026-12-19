// Business decisions (availability, deadlines, amounts) belong to the API.
export function fieldError(control) {
  const { value, type, validity, required, minLength, maxLength } = control;
  if (validity.badInput) return 'Введите число.';
  if (validity.valueMissing || (required && !value.trim())) return 'Заполните это поле.';
  if (!value) return '';
  if (type === 'email' && (validity.typeMismatch || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)))
    return 'Проверьте адрес электронной почты.';
  if (minLength > 0 && value.length < minLength) return 'Минимум символов: ' + minLength + '.';
  if (maxLength > 0 && value.length > maxLength) return 'Максимум символов: ' + maxLength + '.';
  if (type === 'number' && (validity.rangeOverflow || validity.rangeUnderflow || validity.stepMismatch))
    return 'Введите целое число от ' + control.min + ' до ' + control.max + '.';
  if (type === 'file' && control.files[0]?.size === 0) return 'Выбран пустой файл.';
  return validity.valid ? '' : control.validationMessage;
}

export function checkFields(controls) {
  const errors = new Map();
  for (const control of controls) {
    if (!control.willValidate || !control.name) continue;
    const message = fieldError(control);
    if (message) errors.set(control.name, message);
  }
  if (controls.confirm && controls.confirm.value !== controls.newPassword.value)
    errors.set('confirm', 'Пароли не совпадают.');
  return errors;
}
