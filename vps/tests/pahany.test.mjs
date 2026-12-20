import test from 'node:test';
import assert from 'node:assert/strict';
import {parseProductPost} from '../.build/telegram/importer.js';
const post = caption => ({caption,photo:[{file_id:'test'}]});
test('PAHANY parses currency variants and fractional prices',()=>{
 for(const currency of ['₽','Р','р','руб','руб.','рублей','рубля','RUB','rub','RUR']) {
  assert.equal(parseProductPost(post(`Куртка\nразмер: XL\n2 300 ${currency}`)).priceMinor,230000,currency);
 }
 assert.equal(parseProductPost(post('Куртка\nЦена: 1 299,50 RUB')).priceMinor,129950);
});
test('PAHANY unit price wins over bundle; measurements and conditions stay',()=>{
 const p=parseProductPost(post('superdry jackets post\ncond great\nкрасивые куртки\nЗАМЕРЫ:\nдлина 61\nширина 51\n2300Р / 80BYN одна\n3800Р / 131BYN обе сразу\n@leonpivo 📱\n#можнокупить'));
 assert.equal(p.title,'superdry jackets post');assert.equal(p.priceMinor,230000);assert.equal(p.size,'');
 assert.match(p.description,/длина 61/);assert.match(p.description,/3800Р/);assert.doesNotMatch(p.description,/@leonpivo/);
});
test('PAHANY BYN alone and measurements do not invent RUB price',()=>{
 assert.equal(parseProductPost(post('Куртка\nЗАМЕРЫ:\nдлина 61\n80 BYN')).priceMinor,0);
});
test('PAHANY removes contact footer with an adjacent emoji',()=>{
 assert.equal(parseProductPost(post('Худи\ncond excellent\n2200₽ / 77BYN\n@leonpivo🖤')).description,'cond excellent\n2200₽ / 77BYN');
});
