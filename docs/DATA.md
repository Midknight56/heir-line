# Where the demo data came from

Every person, parcel, date and paper in the demo store is invented for this project. No real family, parcel, address
or record is used. St. Elizabeth is a real parish of Jamaica. Cedar Rise is an invented district. The land values are
invented. No third party dataset is used, so no data licence applies.

The source of the demo family is `heir_line/demo.py`. `python -m heir_line seed` writes it into `store/family/`
through Cypher, and `python -m heir_line build` works out the shares.

## The invented people (37)

`test_no_real_people` fails if the store holds a name that is not in this list.

| Id | Name | Born | Died |
| --- | --- | --- | --- |
| `obadiah-ellery` | Obadiah Ellery | 1900-02-11 | 1970-09-30 |
| `louisa-ellery` | Louisa Ellery | 1903-06-21 | 1975-12-02 |
| `josiah-ellery` | Josiah Ellery | 1928-03-14 | 2015-06-10 |
| `hyacinth-ellery` | Hyacinth Ellery | 1930-05-05 | 2011-07-07 |
| `myrtle-ellery` | Myrtle Ellery | 1932-11-02 | 2012-01-20 |
| `iris-pennant` | Iris Pennant | 1950-09-09 | 2023-03-03 |
| `victor-pennant` | Victor Pennant | 1945-01-15 | 2005-04-18 |
| `winston-ellery` | Winston Ellery | 1952-02-02 | 2020-09-15 |
| `gloria-ellery` | Gloria Ellery | 1955-10-01 |  |
| `daphne-grant` | Daphne Grant | 1954-06-06 | 2010-04-04 |
| `errol-grant` | Errol Grant | 1950-01-01 | 2016-05-05 |
| `yvonne-small` | Yvonne Small | 1958-03-30 |  |
| `lloyd-ellery` | Lloyd Ellery | 1957-01-12 | 2022-08-08 |
| `beverley-brown` | Beverley Brown | 1958-02-02 |  |
| `sonia-reid` | Sonia Reid | 1965-04-04 |  |
| `clive-ellery` | Clive Ellery | 1960-10-10 | not known |
| `pearl-shaw` | Pearl Shaw | 1963-03-03 |  |
| `neville-shaw` | Neville Shaw | 1961-07-19 |  |
| `simone-pennant` | Simone Pennant | 1975-07-07 |  |
| `andre-ellery` | Andre Ellery | 2012-02-01 (adopted by Josiah and Iris) |  |
| `marlon-ellery` | Marlon Ellery | 1978-05-12 |  |
| `sharon-ellery` | Sharon Ellery | 1981-01-25 |  |
| `marcia-francis` | Marcia Francis | 1977-08-08 |  |
| `trevor-francis` | Trevor Francis | 1975-11-11 |  |
| `desmond-grant` | Desmond Grant | 1980-02-02 | 2024-11-11 |
| `delroy-grant` | Delroy Grant | 1985-05-05 |  |
| `kemar-ellery` | Kemar Ellery | 1980-03-03 | 2019-01-05 |
| `tanya-ellery` | Tanya Ellery | 1983-09-09 |  |
| `rohan-ellery` | Rohan Ellery | 1986-12-12 | 2025-06-06 |
| `keisha-ellery` | Keisha Ellery | 1988-08-08 |  |
| `kerry-shaw` | Kerry Shaw | 1992-04-14 |  |
| `dane-shaw` | Dane Shaw | 1995-09-03 |  |
| `jaden-ellery` | Jaden Ellery | 2005-05-05 |  |
| `zara-francis` | Zara Francis | 2005-12-20 |  |
| `brianna-ellery` | Brianna Ellery | 2010-06-30 |  |
| `ava-ellery` | Ava Ellery | 2012-04-04 |  |
| `liam-ellery` | Liam Ellery | 2016-01-01 |  |

Not a person: `the-crown` is the holder the engine uses for Item 5 (bona vacantia).

| `the-crown` | The Crown | | |

## The cases the family was built to show

| Case | Who |
| --- | --- |
| A child who died before the parent | Daphne Grant (2010, before Josiah in 2015) |
| A second marriage | Josiah Ellery and Iris Pennant (2014); Iris was married before, to Victor Pennant |
| A partner of 5 years or more counted as a spouse | Sonia Reid, partner of Lloyd Ellery from 2010 |
| A missing death certificate | Lloyd Ellery and Kemar Ellery |
| A missing Court order for a partner | Sonia Reid (the order changes all 6 shares that came through Lloyd's death, so all 6 carry a mark) |
| No known death date | Clive Ellery (no what if is offered for him) |
| A death with a will (not split) | Winston Ellery |
| A death before 1 January 2015 (not split) | Hyacinth Ellery, holder of the pen lot, died 2011 |
| Whole blood before half blood | Desmond Grant's sister Marcia takes; half brother Delroy does not |
| Holders under 18 today | Andre, Ava and Liam Ellery (a what if of their death is refused: N3) |
| The J$10,000 floor on the spouse's first sum | Rohan Ellery's estate (J$67,500) |
| Adopted children | Andre Ellery (holds a share today), Dane Shaw (shows in the what-if for Pearl Shaw) |
