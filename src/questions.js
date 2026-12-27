const YES_NO = ['Yes', 'No'];

// One entry per column of the member sheet, in the sheet's order. The CSV uses these labels as its headings.
// Types: text (the default), date, tel, email. `options` makes a dropdown, `suggest` offers values but accepts any.
// `extra` folds an optional question away behind a button.
// `showIf` hides a question until another one is answered Yes.
export const columns = [
  { id: 'title', label: 'Title', options: ['Apostle', 'Prophet', 'Evangelist', 'Pastor', 'Overseer', 'Elder', 'Deacon', 'Deaconess', 'Prof.', 'Dr.', 'Mr.', 'Mrs.', 'Miss', 'Ms.', 'Master', 'Brother', 'Sister'] },
  { id: 'firstName', label: 'First Name *', required: true },
  { id: 'middleName', label: 'Middle Name', extra: true },
  { id: 'lastName', label: 'Last Name *', required: true },
  { id: 'gender', label: 'Gender *', required: true, options: ['Male', 'Female'] },
  { id: 'dateOfBirth', label: 'Date of Birth *', required: true, type: 'date', past: true },
  { id: 'placeOfBirth', label: 'Place of Birth', extra: true },
  { id: 'phone', label: 'Phone', type: 'tel' },
  { id: 'email', label: 'Email', type: 'email' },
  { id: 'memberType', label: 'Member Type *', required: true, options: ['Member', 'New Convert'], initial: 'Member' },
  { id: 'maritalStatus', label: 'Marital Status', extra: true, options: ['Single', 'Married', 'Divorced', 'Widowed', 'Separated'] },
  { id: 'address', label: 'Address line 1' },
  { id: 'gpsAddress', label: 'GPS Address' },
  { id: 'hometown', label: 'Hometown', extra: true },
  { id: 'streetName', label: 'Street Name' },
  { id: 'city', label: 'City' },
  { id: 'holyGhostBaptism', label: 'HolyGhost Baptism', options: YES_NO },
  { id: 'holySpiritBaptismDate', label: 'Date of HolySpirit Baptism', type: 'date', showIf: 'holyGhostBaptism' },
  { id: 'waterBaptism', label: 'Water Baptism', options: YES_NO },
  { id: 'baptismDate', label: 'Date of Baptism', type: 'date', showIf: 'waterBaptism' },
  { id: 'conversionDate', label: 'Date of Conversion', type: 'date' },
  { id: 'joinedDate', label: 'Date of joining us', type: 'date' },
  { id: 'baptismPlace', label: 'Place of Baptism', showIf: 'waterBaptism' },
  { id: 'baptismMinister', label: 'Officiating Minister Baptism', showIf: 'waterBaptism' },
  { id: 'baptismMinisterChurch', label: 'Officiating Ministers District/Church', showIf: 'waterBaptism' },
  { id: 'communicant', label: 'Communicant?', options: YES_NO },
  { id: 'occupation', label: 'Occupation' },
  { id: 'education', label: 'Level of Education', suggest: ['Basic', 'Secondary', 'Tertiary'] },
  { id: 'dedicated', label: 'Dedicated', options: YES_NO },
  { id: 'dedicationDate', label: 'Dedication Date', type: 'date', showIf: 'dedicated', notBefore: 'dateOfBirth' },
  { id: 'dedicationMinister', label: 'Name of Officiating Minister', showIf: 'dedicated' },
  { id: 'dedicationChurch', label: 'Church where dedication was done', showIf: 'dedicated' },
];

const byId = Object.fromEntries(columns.map((c) => [c.id, c]));
const step = (title, ids) => ({ title, questions: ids.split(' ').map((id) => byId[id]) });

export const steps = [
  step('Personal', 'title firstName middleName lastName gender dateOfBirth placeOfBirth hometown maritalStatus'),
  step('Contact', 'phone email address gpsAddress streetName city'),
  step('Membership', 'memberType joinedDate conversionDate communicant occupation education'),
  step('Baptism', 'holyGhostBaptism holySpiritBaptismDate waterBaptism baptismDate baptismPlace baptismMinister baptismMinisterChurch'),
  step('Dedication', 'dedicated dedicationDate dedicationMinister dedicationChurch'),
];

export const isShown = (question, data) => !question.showIf || data[question.showIf] === 'Yes';
export const initialData = () => Object.fromEntries(columns.filter((c) => c.initial).map((c) => [c.id, c.initial]));
export const today = () => new Date().toISOString().slice(0, 10);
