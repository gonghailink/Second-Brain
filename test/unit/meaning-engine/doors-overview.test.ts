import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { buildDoorsOverview } from '../../../src/lib/meaning-engine/doors-overview';
const load = (p: string) => JSON.parse(readFileSync(fileURLToPath(new URL(p, import.meta.url).href), 'utf8'));
const arxiv = {
  catalog: load('../../../src/lib/meaning-engine/data/arxiv-catalog-card-20261225.json'),
  authors: load('../../../src/lib/meaning-engine/data/arxiv-authors-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/arxiv-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/arxiv-true-readback-20261225.json'),
  affiliation: {
    reprobe: load('../../../src/lib/meaning-engine/data/arxiv-affiliation-reprobe-20261225.json'),
    source39768: load('../../../src/lib/meaning-engine/data/arxiv-39768-affiliation-source-20261225.json'),
  },
};
const crossref = {
  catalog: load('../../../src/lib/meaning-engine/data/crossref-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/crossref-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/crossref-true-readback-20261225.json'),
  author: load('../../../src/lib/meaning-engine/data/crossref-author-affiliation-20261225.json'),
};
const worldbank = {
  catalog: load('../../../src/lib/meaning-engine/data/worldbank-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/worldbank-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/worldbank-true-readback-20261225.json'),
  institution: load('../../../src/lib/meaning-engine/data/worldbank-institution-license-20261225.json'),
};
const usgs = {
  catalog: load('../../../src/lib/meaning-engine/data/usgs-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/usgs-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/usgs-true-readback-20261225.json'),
  reprobe: load('../../../src/lib/meaning-engine/data/usgs-institution-license-reprobe-20261225.json'),
  supplement: load('../../../src/lib/meaning-engine/data/usgs-institution-license-supplement-20261225.json'),
};
const secEdgar = {
  catalog: load('../../../src/lib/meaning-engine/data/sec-edgar-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/sec-edgar-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/sec-edgar-true-readback-20261225.json'),
};
const treasury = {
  catalog: load('../../../src/lib/meaning-engine/data/treasury-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/treasury-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/treasury-true-readback-20261225.json'),
};
const gbif = {
  catalog: load('../../../src/lib/meaning-engine/data/gbif-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/gbif-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/gbif-true-readback-20261225.json'),
};
const pubchem = {
  catalog: load('../../../src/lib/meaning-engine/data/pubchem-catalog-card-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/pubchem-true-readback-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/pubchem-license-check-20261225.json'),
  depositor: load('../../../src/lib/meaning-engine/data/pubchem-depositor-20261225.json'),
};
const fema = { catalog: load('../../../src/lib/meaning-engine/data/fema-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/fema-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/fema-true-readback-20261225.json') };
const eurostat = { catalog: load('../../../src/lib/meaning-engine/data/eurostat-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/eurostat-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/eurostat-true-readback-20261225.json') };
const clinicaltrials = { catalog: load('../../../src/lib/meaning-engine/data/clinicaltrials-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/clinicaltrials-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/clinicaltrials-true-readback-20261225.json') };
const openfda = { catalog: load('../../../src/lib/meaning-engine/data/openfda-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/openfda-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/openfda-true-readback-20261225.json') };
const federalregister = { catalog: load('../../../src/lib/meaning-engine/data/federalregister-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/federalregister-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/federalregister-true-readback-20261225.json') };
const loc = { catalog: load('../../../src/lib/meaning-engine/data/loc-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/loc-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/loc-true-readback-20261225.json') };
const nws = { catalog: load('../../../src/lib/meaning-engine/data/nws-alerts-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/nws-alerts-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/nws-alerts-true-readback-20261225.json') };
const bls = { catalog: load('../../../src/lib/meaning-engine/data/bls-labor-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/bls-labor-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/bls-labor-true-readback-20261225.json') };
const usaspending = { catalog: load('../../../src/lib/meaning-engine/data/usaspending-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/usaspending-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/usaspending-true-readback-20261225.json') };
const nasa = { catalog: load('../../../src/lib/meaning-engine/data/nasa-images-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/nasa-images-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/nasa-images-true-readback-20261225.json') };
const noaa = { catalog: load('../../../src/lib/meaning-engine/data/noaa-tides-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/noaa-tides-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/noaa-tides-true-readback-20261225.json') };
const cdc = { catalog: load('../../../src/lib/meaning-engine/data/cdc-mortality-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/cdc-mortality-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/cdc-mortality-true-readback-20261225.json') };
const epa = { catalog: load('../../../src/lib/meaning-engine/data/epa-tri-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/epa-tri-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/epa-tri-true-readback-20261225.json') };
const who = { catalog: load('../../../src/lib/meaning-engine/data/who-gho-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/who-gho-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/who-gho-true-readback-20261225.json') };
const carbon = { catalog: load('../../../src/lib/meaning-engine/data/carbon-intensity-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/carbon-intensity-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/carbon-intensity-true-readback-20261225.json') };
const europepmc = {
  catalog: load('../../../src/lib/meaning-engine/data/europepmc-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/europepmc-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/europepmc-true-readback-20261225.json'),
};
const uniprot = { catalog: load('../../../src/lib/meaning-engine/data/uniprot-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/uniprot-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/uniprot-true-readback-20261225.json') };
const nhtsa = { catalog: load('../../../src/lib/meaning-engine/data/nhtsa-vpic-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/nhtsa-vpic-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/nhtsa-vpic-true-readback-20261225.json') };
const openfoodfacts = { catalog: load('../../../src/lib/meaning-engine/data/open-food-facts-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/open-food-facts-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/open-food-facts-true-readback-20261225.json') };
const cleveland = { catalog: load('../../../src/lib/meaning-engine/data/cleveland-art-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/cleveland-art-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/cleveland-art-true-readback-20261225.json') };
const itunes = { catalog: load('../../../src/lib/meaning-engine/data/itunes-search-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/itunes-search-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/itunes-search-true-readback-20261225.json') };
const ukpolice = { catalog: load('../../../src/lib/meaning-engine/data/uk-police-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/uk-police-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/uk-police-true-readback-20261225.json') };
const wikidata = { catalog: load('../../../src/lib/meaning-engine/data/wikidata-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/wikidata-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/wikidata-true-readback-20261225.json') };
const github = { catalog: load('../../../src/lib/meaning-engine/data/github-repos-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/github-repos-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/github-repos-true-readback-20261225.json') };
const govuk = { catalog: load('../../../src/lib/meaning-engine/data/govuk-bank-holidays-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/govuk-bank-holidays-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/govuk-bank-holidays-true-readback-20261225.json') };
const nvd = { catalog: load('../../../src/lib/meaning-engine/data/nvd-cve-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/nvd-cve-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/nvd-cve-true-readback-20261225.json') };
const nominatim = { catalog: load('../../../src/lib/meaning-engine/data/nominatim-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/nominatim-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/nominatim-true-readback-20261225.json') };
const npm = { catalog: load('../../../src/lib/meaning-engine/data/npm-registry-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/npm-registry-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/npm-registry-true-readback-20261225.json') };
const ukparliament = { catalog: load('../../../src/lib/meaning-engine/data/uk-parliament-members-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/uk-parliament-members-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/uk-parliament-members-true-readback-20261225.json') };
const tfl = { catalog: load('../../../src/lib/meaning-engine/data/tfl-tube-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/tfl-tube-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/tfl-tube-true-readback-20261225.json') };
const eafloods = { catalog: load('../../../src/lib/meaning-engine/data/ea-floods-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/ea-floods-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/ea-floods-true-readback-20261225.json') };
const fsa = { catalog: load('../../../src/lib/meaning-engine/data/fsa-ratings-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/fsa-ratings-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/fsa-ratings-true-readback-20261225.json') };
const openlibrary = { catalog: load('../../../src/lib/meaning-engine/data/openlibrary-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/openlibrary-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/openlibrary-true-readback-20261225.json') };
const ripestat = { catalog: load('../../../src/lib/meaning-engine/data/ripestat-announced-prefixes-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/ripestat-announced-prefixes-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/ripestat-announced-prefixes-true-readback-20261225.json') };
const coingecko = { catalog: load('../../../src/lib/meaning-engine/data/coingecko-price-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/coingecko-price-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/coingecko-price-true-readback-20261225.json') };
const wikimedia = { catalog: load('../../../src/lib/meaning-engine/data/wikimedia-pageviews-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/wikimedia-pageviews-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/wikimedia-pageviews-true-readback-20261225.json') };
const metno = { catalog: load('../../../src/lib/meaning-engine/data/metno-locationforecast-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/metno-locationforecast-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/metno-locationforecast-true-readback-20261225.json') };
const mlb = { catalog: load('../../../src/lib/meaning-engine/data/mlb-teams-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/mlb-teams-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/mlb-teams-true-readback-20261225.json') };
const awcmetar = { catalog: load('../../../src/lib/meaning-engine/data/awc-metar-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/awc-metar-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/awc-metar-true-readback-20261225.json') };
const cratesio = { catalog: load('../../../src/lib/meaning-engine/data/crates-io-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/crates-io-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/crates-io-true-readback-20261225.json') };
const inaturalist = { catalog: load('../../../src/lib/meaning-engine/data/inaturalist-observations-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/inaturalist-observations-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/inaturalist-observations-true-readback-20261225.json') };
const chembl = { catalog: load('../../../src/lib/meaning-engine/data/chembl-molecule-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/chembl-molecule-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/chembl-molecule-true-readback-20261225.json') };
const datacite = { catalog: load('../../../src/lib/meaning-engine/data/datacite-dois-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/datacite-dois-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/datacite-dois-true-readback-20261225.json') };
const gleif = { catalog: load('../../../src/lib/meaning-engine/data/gleif-lei-records-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/gleif-lei-records-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/gleif-lei-records-true-readback-20261225.json') };
const orcid = { catalog: load('../../../src/lib/meaning-engine/data/orcid-expanded-search-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/orcid-expanded-search-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/orcid-expanded-search-true-readback-20261225.json') };
const internetarchive = { catalog: load('../../../src/lib/meaning-engine/data/internet-archive-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/internet-archive-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/internet-archive-true-readback-20261225.json') };
const doaj = { catalog: load('../../../src/lib/meaning-engine/data/doaj-articles-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/doaj-articles-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/doaj-articles-true-readback-20261225.json') };
const ror = { catalog: load('../../../src/lib/meaning-engine/data/ror-organizations-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/ror-organizations-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/ror-organizations-true-readback-20261225.json') };
const hdx = { catalog: load('../../../src/lib/meaning-engine/data/hdx-datasets-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/hdx-datasets-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/hdx-datasets-true-readback-20261225.json') };
const adviceslip = { catalog: load('../../../src/lib/meaning-engine/data/adviceslip-search-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/adviceslip-search-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/adviceslip-search-true-readback-20261225.json') };
const agify = { catalog: load('../../../src/lib/meaning-engine/data/agify-name-age-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/agify-name-age-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/agify-name-age-true-readback-20261225.json') };
const archlinux = { catalog: load('../../../src/lib/meaning-engine/data/archlinux-packages-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/archlinux-packages-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/archlinux-packages-true-readback-20261225.json') };
const artic = { catalog: load('../../../src/lib/meaning-engine/data/artic-artworks-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/artic-artworks-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/artic-artworks-true-readback-20261225.json') };
const biorxiv = { catalog: load('../../../src/lib/meaning-engine/data/biorxiv-preprints-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/biorxiv-preprints-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/biorxiv-preprints-true-readback-20261225.json') };
const bitbucket = { catalog: load('../../../src/lib/meaning-engine/data/bitbucket-repositories-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/bitbucket-repositories-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/bitbucket-repositories-true-readback-20261225.json') };
const brightsky = { catalog: load('../../../src/lib/meaning-engine/data/brightsky-sources-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/brightsky-sources-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/brightsky-sources-true-readback-20261225.json') };
const canadaopendata = { catalog: load('../../../src/lib/meaning-engine/data/canada-open-data-packages-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/canada-open-data-packages-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/canada-open-data-packages-true-readback-20261225.json') };
const catalogueoflife = { catalog: load('../../../src/lib/meaning-engine/data/catalogue-of-life-datasets-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/catalogue-of-life-datasets-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/catalogue-of-life-datasets-true-readback-20261225.json') };
const catfact = { catalog: load('../../../src/lib/meaning-engine/data/catfact-breeds-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/catfact-breeds-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/catfact-breeds-true-readback-20261225.json') };
const celestrak = { catalog: load('../../../src/lib/meaning-engine/data/celestrak-stations-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/celestrak-stations-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/celestrak-stations-true-readback-20261225.json') };
const cern = { catalog: load('../../../src/lib/meaning-engine/data/cern-opendata-records-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/cern-opendata-records-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/cern-opendata-records-true-readback-20261225.json') };
const cfpb = { catalog: load('../../../src/lib/meaning-engine/data/cfpb-complaints-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/cfpb-complaints-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/cfpb-complaints-true-readback-20261225.json') };
const chesscom = { catalog: load('../../../src/lib/meaning-engine/data/chesscom-leaderboards-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/chesscom-leaderboards-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/chesscom-leaderboards-true-readback-20261225.json') };
const chucknorris = { catalog: load('../../../src/lib/meaning-engine/data/chucknorris-categories-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/chucknorris-categories-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/chucknorris-categories-true-readback-20261225.json') };
const cisa = { catalog: load('../../../src/lib/meaning-engine/data/cisa-kev-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/cisa-kev-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/cisa-kev-true-readback-20261225.json') };
const citybikes = { catalog: load('../../../src/lib/meaning-engine/data/citybikes-networks-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/citybikes-networks-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/citybikes-networks-true-readback-20261225.json') };
const clinicaltables = { catalog: load('../../../src/lib/meaning-engine/data/clinicaltables-rxterms-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/clinicaltables-rxterms-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/clinicaltables-rxterms-true-readback-20261225.json') };
const cms = { catalog: load('../../../src/lib/meaning-engine/data/cms-provider-datasets-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/cms-provider-datasets-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/cms-provider-datasets-true-readback-20261225.json') };
const codeforces = { catalog: load('../../../src/lib/meaning-engine/data/codeforces-contests-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/codeforces-contests-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/codeforces-contests-true-readback-20261225.json') };
const coinbase = { catalog: load('../../../src/lib/meaning-engine/data/coinbase-currencies-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/coinbase-currencies-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/coinbase-currencies-true-readback-20261225.json') };
const coinpaprika = { catalog: load('../../../src/lib/meaning-engine/data/coinpaprika-coins-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/coinpaprika-coins-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/coinpaprika-coins-true-readback-20261225.json') };
const dailymed = { catalog: load('../../../src/lib/meaning-engine/data/dailymed-spls-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/dailymed-spls-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/dailymed-spls-true-readback-20261225.json') };
const datagouvfr = { catalog: load('../../../src/lib/meaning-engine/data/datagouvfr-datasets-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/datagouvfr-datasets-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/datagouvfr-datasets-true-readback-20261225.json') };
const datagovsg = { catalog: load('../../../src/lib/meaning-engine/data/datagovsg-air-temperature-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/datagovsg-air-temperature-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/datagovsg-air-temperature-true-readback-20261225.json') };
const datagovuk = { catalog: load('../../../src/lib/meaning-engine/data/datagovuk-packages-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/datagovuk-packages-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/datagovuk-packages-true-readback-20261225.json') };
const datamuse = { catalog: load('../../../src/lib/meaning-engine/data/datamuse-words-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/datamuse-words-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/datamuse-words-true-readback-20261225.json') };
const dbnomics = { catalog: load('../../../src/lib/meaning-engine/data/dbnomics-datasets-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/dbnomics-datasets-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/dbnomics-datasets-true-readback-20261225.json') };
const dbpedia = { catalog: load('../../../src/lib/meaning-engine/data/dbpedia-cities-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/dbpedia-cities-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/dbpedia-cities-true-readback-20261225.json') };
const deezer = { catalog: load('../../../src/lib/meaning-engine/data/deezer-search-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/deezer-search-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/deezer-search-true-readback-20261225.json') };
const defillama = { catalog: load('../../../src/lib/meaning-engine/data/defillama-chains-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/defillama-chains-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/defillama-chains-true-readback-20261225.json') };
const devto = { catalog: load('../../../src/lib/meaning-engine/data/devto-articles-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/devto-articles-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/devto-articles-true-readback-20261225.json') };
const dictionaryapi = { catalog: load('../../../src/lib/meaning-engine/data/dictionaryapi-entries-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/dictionaryapi-entries-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/dictionaryapi-entries-true-readback-20261225.json') };
const digimon = { catalog: load('../../../src/lib/meaning-engine/data/digimon-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/digimon-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/digimon-true-readback-20261225.json') };
const disney = { catalog: load('../../../src/lib/meaning-engine/data/disney-characters-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/disney-characters-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/disney-characters-true-readback-20261225.json') };
const dockerhub = { catalog: load('../../../src/lib/meaning-engine/data/docker-hub-repositories-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/docker-hub-repositories-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/docker-hub-repositories-true-readback-20261225.json') };
const dogapi = { catalog: load('../../../src/lib/meaning-engine/data/dogapi-breeds-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/dogapi-breeds-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/dogapi-breeds-true-readback-20261225.json') };
const ebiols = { catalog: load('../../../src/lib/meaning-engine/data/ebi-ols-ontologies-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/ebi-ols-ontologies-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/ebi-ols-ontologies-true-readback-20261225.json') };
const ecb = { catalog: load('../../../src/lib/meaning-engine/data/ecb-icp-hicp-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/ecb-icp-hicp-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/ecb-icp-hicp-true-readback-20261225.json') };
const eccc = { catalog: load('../../../src/lib/meaning-engine/data/eccc-climate-stations-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/eccc-climate-stations-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/eccc-climate-stations-true-readback-20261225.json') };
const ecfr = { catalog: load('../../../src/lib/meaning-engine/data/ecfr-titles-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/ecfr-titles-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/ecfr-titles-true-readback-20261225.json') };
const emojihub = { catalog: load('../../../src/lib/meaning-engine/data/emojihub-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/emojihub-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/emojihub-true-readback-20261225.json') };
const endoflife = { catalog: load('../../../src/lib/meaning-engine/data/endoflife-python-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/endoflife-python-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/endoflife-python-true-readback-20261225.json') };
const ensembl = { catalog: load('../../../src/lib/meaning-engine/data/ensembl-species-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/ensembl-species-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/ensembl-species-true-readback-20261225.json') };
const eol = { catalog: load('../../../src/lib/meaning-engine/data/eol-search-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/eol-search-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/eol-search-true-readback-20261225.json') };
const eonet = { catalog: load('../../../src/lib/meaning-engine/data/eonet-events-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/eonet-events-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/eonet-events-true-readback-20261225.json') };
const exchangerate = { catalog: load('../../../src/lib/meaning-engine/data/exchangerate-rates-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/exchangerate-rates-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/exchangerate-rates-true-readback-20261225.json') };
const exoplanet = { catalog: load('../../../src/lib/meaning-engine/data/exoplanet-archive-ps-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/exoplanet-archive-ps-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/exoplanet-archive-ps-true-readback-20261225.json') };
const fbi = { catalog: load('../../../src/lib/meaning-engine/data/fbi-wanted-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/fbi-wanted-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/fbi-wanted-true-readback-20261225.json') };
const fdic = { catalog: load('../../../src/lib/meaning-engine/data/fdic-institutions-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/fdic-institutions-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/fdic-institutions-true-readback-20261225.json') };
const firstepss = { catalog: load('../../../src/lib/meaning-engine/data/first-epss-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/first-epss-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/first-epss-true-readback-20261225.json') };
const flathub = { catalog: load('../../../src/lib/meaning-engine/data/flathub-popular-apps-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/flathub-popular-apps-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/flathub-popular-apps-true-readback-20261225.json') };
const frankfurter = { catalog: load('../../../src/lib/meaning-engine/data/frankfurter-currencies-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/frankfurter-currencies-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/frankfurter-currencies-true-readback-20261225.json') };
const fruityvice = { catalog: load('../../../src/lib/meaning-engine/data/fruityvice-fruits-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/fruityvice-fruits-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/fruityvice-fruits-true-readback-20261225.json') };
const genderize = { catalog: load('../../../src/lib/meaning-engine/data/genderize-name-gender-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/genderize-name-gender-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/genderize-name-gender-true-readback-20261225.json') };
const geonet = { catalog: load('../../../src/lib/meaning-engine/data/geonet-quakes-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/geonet-quakes-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/geonet-quakes-true-readback-20261225.json') };
const ghibli = { catalog: load('../../../src/lib/meaning-engine/data/ghibli-films-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/ghibli-films-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/ghibli-films-true-readback-20261225.json') };
const gitlab = { catalog: load('../../../src/lib/meaning-engine/data/gitlab-projects-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/gitlab-projects-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/gitlab-projects-true-readback-20261225.json') };
const googledns = { catalog: load('../../../src/lib/meaning-engine/data/google-dns-resolve-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/google-dns-resolve-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/google-dns-resolve-true-readback-20261225.json') };
const gutendex = { catalog: load('../../../src/lib/meaning-engine/data/gutendex-books-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/gutendex-books-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/gutendex-books-true-readback-20261225.json') };
const gvp = { catalog: load('../../../src/lib/meaning-engine/data/gvp-volcanoes-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/gvp-volcanoes-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/gvp-volcanoes-true-readback-20261225.json') };
const hal = { catalog: load('../../../src/lib/meaning-engine/data/hal-search-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/hal-search-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/hal-search-true-readback-20261225.json') };
const hex = { catalog: load('../../../src/lib/meaning-engine/data/hex-packages-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/hex-packages-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/hex-packages-true-readback-20261225.json') };
const hgnc = { catalog: load('../../../src/lib/meaning-engine/data/hgnc-symbol-search-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/hgnc-symbol-search-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/hgnc-symbol-search-true-readback-20261225.json') };
const hipolabs = { catalog: load('../../../src/lib/meaning-engine/data/hipolabs-universities-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/hipolabs-universities-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/hipolabs-universities-true-readback-20261225.json') };
const hko = { catalog: load('../../../src/lib/meaning-engine/data/hko-rainfall-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/hko-rainfall-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/hko-rainfall-true-readback-20261225.json') };
const hn = { catalog: load('../../../src/lib/meaning-engine/data/hn-algolia-search-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/hn-algolia-search-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/hn-algolia-search-true-readback-20261225.json') };
const huggingface = { catalog: load('../../../src/lib/meaning-engine/data/huggingface-models-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/huggingface-models-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/huggingface-models-true-readback-20261225.json') };
const ibge = { catalog: load('../../../src/lib/meaning-engine/data/ibge-estados-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/ibge-estados-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/ibge-estados-true-readback-20261225.json') };
const imf = { catalog: load('../../../src/lib/meaning-engine/data/imf-indicators-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/imf-indicators-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/imf-indicators-true-readback-20261225.json') };
const inspire = { catalog: load('../../../src/lib/meaning-engine/data/inspire-literature-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/inspire-literature-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/inspire-literature-true-readback-20261225.json') };
const itis = { catalog: load('../../../src/lib/meaning-engine/data/itis-common-name-search-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/itis-common-name-search-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/itis-common-name-search-true-readback-20261225.json') };
const jma = { catalog: load('../../../src/lib/meaning-engine/data/jma-forecast-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/jma-forecast-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/jma-forecast-true-readback-20261225.json') };
const jokeapi = { catalog: load('../../../src/lib/meaning-engine/data/jokeapi-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/jokeapi-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/jokeapi-true-readback-20261225.json') };
const jolpica = { catalog: load('../../../src/lib/meaning-engine/data/jolpica-f1-drivers-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/jolpica-f1-drivers-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/jolpica-f1-drivers-true-readback-20261225.json') };
const jplcad = { catalog: load('../../../src/lib/meaning-engine/data/jpl-cad-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/jpl-cad-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/jpl-cad-true-readback-20261225.json') };
const kegg = { catalog: load('../../../src/lib/meaning-engine/data/kegg-pathway-hsa-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/kegg-pathway-hsa-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/kegg-pathway-hsa-true-readback-20261225.json') };
const kraken = { catalog: load('../../../src/lib/meaning-engine/data/kraken-ticker-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/kraken-ticker-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/kraken-ticker-true-readback-20261225.json') };
const languagetool = { catalog: load('../../../src/lib/meaning-engine/data/languagetool-languages-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/languagetool-languages-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/languagetool-languages-true-readback-20261225.json') };
const launchlibrary = { catalog: load('../../../src/lib/meaning-engine/data/launchlibrary-upcoming-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/launchlibrary-upcoming-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/launchlibrary-upcoming-true-readback-20261225.json') };
const lichess = { catalog: load('../../../src/lib/meaning-engine/data/lichess-leaderboard-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/lichess-leaderboard-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/lichess-leaderboard-true-readback-20261225.json') };
const mangadex = { catalog: load('../../../src/lib/meaning-engine/data/mangadex-manga-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/mangadex-manga-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/mangadex-manga-true-readback-20261225.json') };
const maven = { catalog: load('../../../src/lib/meaning-engine/data/maven-search-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/maven-search-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/maven-search-true-readback-20261225.json') };
const mempool = { catalog: load('../../../src/lib/meaning-engine/data/mempool-mining-pools-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/mempool-mining-pools-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/mempool-mining-pools-true-readback-20261225.json') };
const mesh = { catalog: load('../../../src/lib/meaning-engine/data/mesh-descriptor-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/mesh-descriptor-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/mesh-descriptor-true-readback-20261225.json') };
const metdepartments = { catalog: load('../../../src/lib/meaning-engine/data/met-departments-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/met-departments-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/met-departments-true-readback-20261225.json') };
const metacpan = { catalog: load('../../../src/lib/meaning-engine/data/metacpan-releases-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/metacpan-releases-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/metacpan-releases-true-readback-20261225.json') };
const metmuseum = { catalog: load('../../../src/lib/meaning-engine/data/metmuseum-collection-search-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/metmuseum-collection-search-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/metmuseum-collection-search-true-readback-20261225.json') };
const mozilla = { catalog: load('../../../src/lib/meaning-engine/data/mozilla-addons-search-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/mozilla-addons-search-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/mozilla-addons-search-true-readback-20261225.json') };
const musicbrainz = { catalog: load('../../../src/lib/meaning-engine/data/musicbrainz-artists-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/musicbrainz-artists-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/musicbrainz-artists-true-readback-20261225.json') };
const nager = { catalog: load('../../../src/lib/meaning-engine/data/nager-holidays-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/nager-holidays-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/nager-holidays-true-readback-20261225.json') };
const nationalize = { catalog: load('../../../src/lib/meaning-engine/data/nationalize-name-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/nationalize-name-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/nationalize-name-true-readback-20261225.json') };
const nbp = { catalog: load('../../../src/lib/meaning-engine/data/nbp-rates-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/nbp-rates-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/nbp-rates-true-readback-20261225.json') };
const ncbi = { catalog: load('../../../src/lib/meaning-engine/data/ncbi-einfo-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/ncbi-einfo-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/ncbi-einfo-true-readback-20261225.json') };
const nhl = { catalog: load('../../../src/lib/meaning-engine/data/nhl-standings-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/nhl-standings-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/nhl-standings-true-readback-20261225.json') };
const nobel = { catalog: load('../../../src/lib/meaning-engine/data/nobel-prizes-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/nobel-prizes-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/nobel-prizes-true-readback-20261225.json') };
const nodejs = { catalog: load('../../../src/lib/meaning-engine/data/nodejs-dist-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/nodejs-dist-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/nodejs-dist-true-readback-20261225.json') };
const nsf = { catalog: load('../../../src/lib/meaning-engine/data/nsf-awards-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/nsf-awards-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/nsf-awards-true-readback-20261225.json') };
const nuget = { catalog: load('../../../src/lib/meaning-engine/data/nuget-search-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/nuget-search-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/nuget-search-true-readback-20261225.json') };
const nyc311 = { catalog: load('../../../src/lib/meaning-engine/data/nyc311-requests-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/nyc311-requests-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/nyc311-requests-true-readback-20261225.json') };
const nyfed = { catalog: load('../../../src/lib/meaning-engine/data/nyfed-ref-rates-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/nyfed-ref-rates-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/nyfed-ref-rates-true-readback-20261225.json') };
const obis = { catalog: load('../../../src/lib/meaning-engine/data/obis-occurrence-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/obis-occurrence-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/obis-occurrence-true-readback-20261225.json') };
const ons = { catalog: load('../../../src/lib/meaning-engine/data/ons-datasets-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/ons-datasets-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/ons-datasets-true-readback-20261225.json') };
const openaire = { catalog: load('../../../src/lib/meaning-engine/data/openaire-publications-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/openaire-publications-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/openaire-publications-true-readback-20261225.json') };
const openalex = { catalog: load('../../../src/lib/meaning-engine/data/openalex-works-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/openalex-works-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/openalex-works-true-readback-20261225.json') };
const opendota = { catalog: load('../../../src/lib/meaning-engine/data/opendota-heroes-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/opendota-heroes-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/opendota-heroes-true-readback-20261225.json') };
const openligadb = { catalog: load('../../../src/lib/meaning-engine/data/openligadb-leagues-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/openligadb-leagues-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/openligadb-leagues-true-readback-20261225.json') };
const openmeteo = { catalog: load('../../../src/lib/meaning-engine/data/openmeteo-geocoding-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/openmeteo-geocoding-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/openmeteo-geocoding-true-readback-20261225.json') };
const opensensemap = { catalog: load('../../../src/lib/meaning-engine/data/opensensemap-boxes-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/opensensemap-boxes-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/opensensemap-boxes-true-readback-20261225.json') };
const opensky = { catalog: load('../../../src/lib/meaning-engine/data/opensky-states-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/opensky-states-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/opensky-states-true-readback-20261225.json') };
const opentdb = { catalog: load('../../../src/lib/meaning-engine/data/opentdb-counts-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/opentdb-counts-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/opentdb-counts-true-readback-20261225.json') };
const opentopodata = { catalog: load('../../../src/lib/meaning-engine/data/opentopodata-srtm90m-elevation-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/opentopodata-srtm90m-elevation-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/opentopodata-srtm90m-elevation-true-readback-20261225.json') };
const optimade = { catalog: load('../../../src/lib/meaning-engine/data/optimade-structures-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/optimade-structures-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/optimade-structures-true-readback-20261225.json') };
const osrm = { catalog: load('../../../src/lib/meaning-engine/data/osrm-route-driving-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/osrm-route-driving-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/osrm-route-driving-true-readback-20261225.json') };
const packagist = { catalog: load('../../../src/lib/meaning-engine/data/packagist-search-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/packagist-search-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/packagist-search-true-readback-20261225.json') };
const paleobiodb = { catalog: load('../../../src/lib/meaning-engine/data/paleobiodb-occurrences-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/paleobiodb-occurrences-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/paleobiodb-occurrences-true-readback-20261225.json') };
const peeringdb = { catalog: load('../../../src/lib/meaning-engine/data/peeringdb-networks-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/peeringdb-networks-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/peeringdb-networks-true-readback-20261225.json') };
const picsum = { catalog: load('../../../src/lib/meaning-engine/data/picsum-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/picsum-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/picsum-true-readback-20261225.json') };
const plos = { catalog: load('../../../src/lib/meaning-engine/data/plos-search-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/plos-search-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/plos-search-true-readback-20261225.json') };
const poetrydb = { catalog: load('../../../src/lib/meaning-engine/data/poetrydb-authors-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/poetrydb-authors-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/poetrydb-authors-true-readback-20261225.json') };
const pokeapi = { catalog: load('../../../src/lib/meaning-engine/data/pokeapi-pokemon-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/pokeapi-pokemon-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/pokeapi-pokemon-true-readback-20261225.json') };
const postcodes = { catalog: load('../../../src/lib/meaning-engine/data/postcodes-uk-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/postcodes-uk-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/postcodes-uk-true-readback-20261225.json') };
const pubmed = { catalog: load('../../../src/lib/meaning-engine/data/pubmed-esearch-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/pubmed-esearch-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/pubmed-esearch-true-readback-20261225.json') };
const pypi = { catalog: load('../../../src/lib/meaning-engine/data/pypi-package-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/pypi-package-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/pypi-package-true-readback-20261225.json') };
const rcsb = { catalog: load('../../../src/lib/meaning-engine/data/rcsb-pdb-entries-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/rcsb-pdb-entries-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/rcsb-pdb-entries-true-readback-20261225.json') };
const reactome = { catalog: load('../../../src/lib/meaning-engine/data/reactome-search-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/reactome-search-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/reactome-search-true-readback-20261225.json') };
const rickandmorty = { catalog: load('../../../src/lib/meaning-engine/data/rickandmorty-characters-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/rickandmorty-characters-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/rickandmorty-characters-true-readback-20261225.json') };
const rubygems = { catalog: load('../../../src/lib/meaning-engine/data/rubygems-search-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/rubygems-search-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/rubygems-search-true-readback-20261225.json') };
const sampleapis = { catalog: load('../../../src/lib/meaning-engine/data/sampleapis-coffee-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/sampleapis-coffee-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/sampleapis-coffee-true-readback-20261225.json') };
const scryfall = { catalog: load('../../../src/lib/meaning-engine/data/scryfall-cards-search-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/scryfall-cards-search-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/scryfall-cards-search-true-readback-20261225.json') };
const socrata = { catalog: load('../../../src/lib/meaning-engine/data/socrata-catalog-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/socrata-catalog-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/socrata-catalog-true-readback-20261225.json') };
const spaceflight = { catalog: load('../../../src/lib/meaning-engine/data/spaceflight-articles-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/spaceflight-articles-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/spaceflight-articles-true-readback-20261225.json') };
const ssb = { catalog: load('../../../src/lib/meaning-engine/data/ssb-subjects-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/ssb-subjects-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/ssb-subjects-true-readback-20261225.json') };
const sunrise = { catalog: load('../../../src/lib/meaning-engine/data/sunrisesunset-solar-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/sunrisesunset-solar-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/sunrisesunset-solar-true-readback-20261225.json') };
const swapi = { catalog: load('../../../src/lib/meaning-engine/data/swapi-starships-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/swapi-starships-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/swapi-starships-true-readback-20261225.json') };
const swpc = { catalog: load('../../../src/lib/meaning-engine/data/swpc-alerts-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/swpc-alerts-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/swpc-alerts-true-readback-20261225.json') };
const uncomtrade = { catalog: load('../../../src/lib/meaning-engine/data/un-comtrade-preview-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/un-comtrade-preview-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/un-comtrade-preview-true-readback-20261225.json') };
const unsdg = { catalog: load('../../../src/lib/meaning-engine/data/un-sdg-goals-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/un-sdg-goals-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/un-sdg-goals-true-readback-20261225.json') };
const unhcr = { catalog: load('../../../src/lib/meaning-engine/data/unhcr-population-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/unhcr-population-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/unhcr-population-true-readback-20261225.json') };
const usgswater = { catalog: load('../../../src/lib/meaning-engine/data/usgs-water-streamflow-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/usgs-water-streamflow-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/usgs-water-streamflow-true-readback-20261225.json') };
const vam = { catalog: load('../../../src/lib/meaning-engine/data/vam-objects-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/vam-objects-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/vam-objects-true-readback-20261225.json') };
const wikipedia = { catalog: load('../../../src/lib/meaning-engine/data/wikipedia-search-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/wikipedia-search-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/wikipedia-search-true-readback-20261225.json') };
const wordpress = { catalog: load('../../../src/lib/meaning-engine/data/wordpress-plugins-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/wordpress-plugins-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/wordpress-plugins-true-readback-20261225.json') };
const worms = { catalog: load('../../../src/lib/meaning-engine/data/worms-aphia-records-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/worms-aphia-records-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/worms-aphia-records-true-readback-20261225.json') };
const ygoprodeck = { catalog: load('../../../src/lib/meaning-engine/data/ygoprodeck-cards-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/ygoprodeck-cards-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/ygoprodeck-cards-true-readback-20261225.json') };
const zenodo = { catalog: load('../../../src/lib/meaning-engine/data/zenodo-records-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/zenodo-records-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/zenodo-records-true-readback-20261225.json') };
const zippopotam = { catalog: load('../../../src/lib/meaning-engine/data/zippopotam-postal-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/zippopotam-postal-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/zippopotam-postal-true-readback-20261225.json') };
const thecocktaildb = { catalog: load('../../../src/lib/meaning-engine/data/thecocktaildb-search-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/thecocktaildb-search-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/thecocktaildb-search-true-readback-20261225.json') };
const themealdb = { catalog: load('../../../src/lib/meaning-engine/data/themealdb-search-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/themealdb-search-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/themealdb-search-true-readback-20261225.json') };
const tvmaze = { catalog: load('../../../src/lib/meaning-engine/data/tvmaze-shows-search-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/tvmaze-shows-search-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/tvmaze-shows-search-true-readback-20261225.json') };
const ucsc = { catalog: load('../../../src/lib/meaning-engine/data/ucsc-genomes-catalog-card-20261225.json'),
  license: load('../../../src/lib/meaning-engine/data/ucsc-genomes-license-check-20261225.json'),
  readback: load('../../../src/lib/meaning-engine/data/ucsc-genomes-true-readback-20261225.json') };
const ALL = { arxiv, crossref, europepmc, worldbank, usgs, secEdgar, treasury, gbif, pubchem, fema, eurostat, clinicaltrials, openfda, federalregister, loc, nws, bls, usaspending, nasa, noaa, cdc, epa, who, carbon, uniprot, nhtsa, openfoodfacts, cleveland, itunes, ukpolice, wikidata, github, govuk, nvd, nominatim, npm, ukparliament, tfl, eafloods, fsa, openlibrary, ripestat, coingecko, wikimedia, metno, mlb, awcmetar, cratesio, inaturalist, chembl, datacite, gleif, orcid, internetarchive, doaj, ror, hdx, adviceslip, agify, archlinux, artic, biorxiv, bitbucket, brightsky, canadaopendata, catalogueoflife, catfact, celestrak, cern, cfpb, chesscom, chucknorris, cisa, citybikes, clinicaltables, cms, codeforces, coinbase, coinpaprika, dailymed, datagouvfr, datagovsg, datagovuk, datamuse, dbnomics, dbpedia, deezer, defillama, devto, dictionaryapi, digimon, disney, dockerhub, dogapi, ebiols, ecb, eccc, ecfr, emojihub, endoflife, ensembl, eol, eonet, exchangerate, exoplanet, fbi, fdic, firstepss, flathub, frankfurter, fruityvice, genderize, geonet, ghibli, gitlab, googledns, gutendex, gvp, hal, hex, hgnc, hipolabs, hko, hn, huggingface, ibge, imf, inspire, itis, jma, jokeapi, jolpica, jplcad, kegg, kraken, languagetool, launchlibrary, lichess, mangadex, maven, mempool, mesh, metdepartments, metacpan, metmuseum, mozilla, musicbrainz, nager, nationalize, nbp, ncbi, nhl, nobel, nodejs, nsf, nuget, nyc311, nyfed, obis, ons, openaire, openalex, opendota, openligadb, openmeteo, opensensemap, opensky, opentdb, opentopodata, optimade, osrm, packagist, paleobiodb, peeringdb, picsum, plos, poetrydb, pokeapi, postcodes, pubmed, pypi, rcsb, reactome, rickandmorty, rubygems, sampleapis, scryfall, socrata, spaceflight, ssb, sunrise, swapi, swpc, uncomtrade, unsdg, unhcr, usgswater, vam, wikipedia, wordpress, worms, ygoprodeck, zenodo, zippopotam, thecocktaildb, themealdb, tvmaze, ucsc };
describe('meaning-engine doors overview (real evidence)', () => {
  it('二百零四槽汇总:二百零四门登记ready,二百零四门真读done,八维pass二百零一门(SEC/USAspending/NHTSA许可维pending),delivered与闭环恒0', () => {
    const o = buildDoorsOverview(ALL);
    expect(o.cmd).toBe('CMD20261225254');
    expect(o.doors.map((d) => d.source)).toEqual(['arxiv', 'crossref', 'europepmc', 'worldbank', 'usgs-earthquake', 'sec-edgar', 'us-treasury-fiscaldata', 'gbif-occurrence', 'pubchem-compound', 'fema-disaster-declarations', 'eurostat-demo-pjan', 'clinicaltrials-gov-studies', 'openfda-drug-enforcement', 'federal-register-documents', 'loc-search', 'nws-alerts', 'bls-labor', 'usaspending', 'nasa-images', 'noaa-tides', 'cdc-nchs-mortality', 'epa-tri', 'who-gho', 'carbon-intensity-gb', 'uniprot', 'nhtsa-vpic', 'open-food-facts', 'cleveland-museum-of-art', 'apple-itunes-search', 'uk-police', 'wikidata', 'github-repos', 'govuk-bank-holidays', 'nvd-cve', 'nominatim', 'npm-registry', 'uk-parliament-members', 'tfl-tube-status', 'ea-floods', 'fsa-ratings', 'openlibrary', 'ripestat-announced-prefixes', 'coingecko-price', 'wikimedia-pageviews', 'metno-locationforecast', 'mlb-teams', 'awc-metar', 'crates-io', 'inaturalist-observations', 'chembl-molecule', 'datacite-dois', 'gleif-lei-records', 'orcid-expanded-search', 'internet-archive', 'doaj-articles', 'ror-organizations', 'hdx-datasets', 'adviceslip-search', 'agify-name-age', 'archlinux-packages', 'artic-artworks', 'biorxiv-preprints', 'bitbucket-repositories', 'brightsky-sources', 'canada-open-data-packages', 'catalogue-of-life-datasets', 'catfact-breeds', 'celestrak-stations', 'cern-opendata-records', 'cfpb-complaints', 'chesscom-leaderboards', 'chucknorris-categories', 'cisa-kev', 'citybikes-networks', 'clinicaltables-rxterms', 'cms-provider-datasets', 'codeforces-contests', 'coinbase-currencies', 'coinpaprika-coins', 'dailymed-spls', 'datagouvfr-datasets', 'datagovsg-air-temperature', 'datagovuk-packages', 'datamuse-words', 'dbnomics-datasets', 'dbpedia-cities', 'deezer-search', 'defillama-chains', 'devto-articles', 'dictionaryapi-entries', 'digimon', 'disney-characters', 'docker-hub-repositories', 'dogapi-breeds', 'ebi-ols-ontologies', 'ecb-icp-hicp', 'eccc-climate-stations', 'ecfr-titles', 'emojihub', 'endoflife-python', 'ensembl-species', 'eol-search', 'eonet-events', 'exchangerate-rates', 'exoplanet-archive-ps', 'fbi-wanted', 'fdic-institutions', 'first-epss', 'flathub-popular-apps', 'frankfurter-currencies', 'fruityvice-fruits', 'genderize-name-gender', 'geonet-quakes', 'ghibli-films', 'gitlab-projects', 'google-dns-resolve', 'gutendex-books', 'gvp-volcanoes', 'hal-search', 'hex-packages', 'hgnc-symbol-search', 'hipolabs-universities', 'hko-rainfall', 'hn-algolia-search', 'huggingface-models', 'ibge-estados', 'imf-indicators', 'inspire-literature', 'itis-common-name-search', 'jma-forecast', 'jokeapi', 'jolpica-f1-drivers', 'jpl-cad', 'kegg-pathway-hsa', 'kraken-ticker', 'languagetool-languages', 'launchlibrary-upcoming', 'lichess-leaderboard', 'mangadex-manga', 'maven-search', 'mempool-mining-pools', 'mesh-descriptor', 'met-departments', 'metacpan-releases', 'metmuseum-collection-search', 'mozilla-addons-search', 'musicbrainz-artists', 'nager-holidays', 'nationalize-name', 'nbp-rates', 'ncbi-einfo', 'nhl-standings', 'nobel-prizes', 'nodejs-dist', 'nsf-awards', 'nuget-search', 'nyc311-requests', 'nyfed-ref-rates', 'obis-occurrence', 'ons-datasets', 'openaire-publications', 'openalex-works', 'opendota-heroes', 'openligadb-leagues', 'openmeteo-geocoding', 'opensensemap-boxes', 'opensky-states', 'opentdb-counts', 'opentopodata-srtm90m-elevation', 'optimade-structures', 'osrm-route-driving', 'packagist-search', 'paleobiodb-occurrences', 'peeringdb-networks', 'picsum', 'plos-search', 'poetrydb-authors', 'pokeapi-pokemon', 'postcodes-uk', 'pubmed-esearch', 'pypi-package', 'rcsb-pdb-entries', 'reactome-search', 'rickandmorty-characters', 'rubygems-search', 'sampleapis-coffee', 'scryfall-cards-search', 'socrata-catalog', 'spaceflight-articles', 'ssb-subjects', 'sunrisesunset-solar', 'swapi-starships', 'swpc-alerts', 'un-comtrade-preview', 'un-sdg-goals', 'unhcr-population', 'usgs-water-streamflow', 'vam-objects', 'wikipedia-search', 'wordpress-plugins', 'worms-aphia-records', 'ygoprodeck-cards', 'zenodo-records', 'zippopotam-postal', 'thecocktaildb-search', 'themealdb-search', 'tvmaze-shows-search', 'ucsc-genomes']);
    const [a, c, e, w, u, sec, tr, gb, pc, fe, eu, ct, of, fr, lc, nw, bl, us, na, no, cd, ep, wh, ca, up, nh, off, cm, it2, uk2, wd, gh, gu, nv, nom, npm2, ukp, tfl2, ea2, fsa2, ol2, ripe2, cg2, wm2, met2, mlb2, awc2, crates2, inat2, chembl2, datacite2, gleif2, orcid2, ia2, doaj2, ror2, hdx2, adviceslip2, agify2, archlinux2, artic2, biorxiv2, bitbucket2, brightsky2, canadaopendata2, catalogueoflife2, catfact2, celestrak2, cern2, cfpb2, chesscom2, chucknorris2, cisa2, citybikes2, clinicaltables2, cms2, codeforces2, coinbase2, coinpaprika2, dailymed2, datagouvfr2, datagovsg2, datagovuk2, datamuse2, dbnomics2, dbpedia2, deezer2, defillama2, devto2, dictionaryapi2, digimon2, disney2, dockerhub2, dogapi2, ebiols2, ecb2, eccc2, ecfr2, emojihub2, endoflife2, ensembl2, eol2, eonet2, exchangerate2, exoplanet2, fbi2, fdic2, firstepss2, flathub2, frankfurter2, fruityvice2, genderize2, geonet2, ghibli2, gitlab2, googledns2, gutendex2, gvp2, hal2, hex2, hgnc2, hipolabs2, hko2, hn2, huggingface2, ibge2, imf2, inspire2, itis2, jma2, jokeapi2, jolpica2, jplcad2, kegg2, kraken2, languagetool2, launchlibrary2, lichess2, mangadex2, maven2, mempool2, mesh2, metdepartments2, metacpan2, metmuseum2, mozilla2, musicbrainz2, nager2, nationalize2, nbp2, ncbi2, nhl2, nobel2, nodejs2, nsf2, nuget2, nyc3112, nyfed2, obis2, ons2, openaire2, openalex2, opendota2, openligadb2, openmeteo2, opensensemap2, opensky2, opentdb2, opentopodata2, optimade2, osrm2, packagist2, paleobiodb2, peeringdb2, picsum2, plos2, poetrydb2, pokeapi2, postcodes2, pubmed2, pypi2, rcsb2, reactome2, rickandmorty2, rubygems2, sampleapis2, scryfall2, socrata2, spaceflight2, ssb2, sunrise2, swapi2, swpc2, uncomtrade2, unsdg2, unhcr2, usgswater2, vam2, wikipedia2, wordpress2, worms2, ygoprodeck2, zenodo2, zippopotam2, thecocktaildb2, themealdb2, tvmaze2, ucsc2] = o.doors;
    expect(a.catalogState).toBe('registered');
    expect(a.sha256).toBe('ca54258138965ccda40e134f694404c72930daf159254f971cece867f9dddffe');
    expect(a.totalResults).toBe(221740); expect(a.sampleCount).toBe(3);
    expect(a.sendJudge).toBe('ready'); expect(a.baweiVerdict).toBe('pass');
    expect(a.trueReadback).toBe('done');
    expect(c.catalogState).toBe('registered');
    expect(c.sha256).toBe('378a4aea98c6c66aa300942ca70f9f2983c3eae161d47dde307780988db2e5ca');
    expect(c.totalResults).toBe(1807713); expect(c.sendJudge).toBe('ready');
    expect(c.baweiVerdict).toBe('pass'); expect(c.trueReadback).toBe('done');
    expect(e.catalogState).toBe('registered');
    expect(e.sha256).toBe('f063b7eb908246ce5771a720335046af4fc13a41322fe552cf59fc650b80161f');
    expect(e.totalResults).toBe(110288);
    expect(e.entryKeys).toEqual(['43123561', '43224043', '42888106']);
    expect(e.sendJudge).toBe('ready'); expect(e.baweiVerdict).toBe('pass');
    expect(e.trueReadback).toBe('done');
    expect(e.pendingItems.join('\n')).toContain('真读回读 done:checked=3 titleMatch=3/3');
    expect(w.catalogState).toBe('registered');
    expect(w.sha256).toBe('232a9ba699e7ffb5b9d6de79944afa688da5762bcf259f57090c993ea58973d1');
    expect(w.totalResults).toBe(296); expect(w.entryKeys).toEqual(['ABW', 'AFE', 'AFG']);
    expect(w.sendJudge).toBe('ready'); expect(w.baweiVerdict).toBe('pass');
    expect(w.trueReadback).toBe('done');
    expect(w.pendingItems.join('\n')).toContain('真读回读 done:checked=3 nameMatch=3/3');
    expect(u.catalogState).toBe('registered');
    expect(u.sha256).toBe('ecde43343c8216eeee14eefadfd0e144a5e90875b1b2d17afdce00b5af318f75');
    expect(u.totalResults).toBeNull(); expect(u.countDefaultWindow).toBe(160);
    expect(u.entryKeys).toEqual(['us7000u8cg', 'us7000u8cb', 'us7000u8c3']);
    expect(u.sendJudge).toBe('ready'); expect(u.baweiVerdict).toBe('pass');
    expect(u.trueReadback).toBe('done');
    expect(u.pendingItems.join('\n')).toContain('真读回读 done:checked=3 placeMatch=3/3');
    expect(sec.catalogState).toBe('registered');
    expect(sec.sha256).toBe('221a81c10669d7a810d5ced67d05a99b87751a0ea497564b2c52ac51786ee0b6');
    expect(sec.totalResults).toBeNull(); expect(sec.recentCount).toBe(1000);
    expect(sec.entryKeys).toEqual(['0001140361-26-049485', '0001950047-26-012600', '0001140361-26-048649']);
    expect(sec.sendJudge).toBe('ready'); expect(sec.baweiVerdict).toBe('pending');
    expect(sec.trueReadback).toBe('done');
    expect(sec.pendingItems.join('\n')).toContain('真读回读 done:checked=3 issuerMatch=3/3');
    expect(tr.catalogState).toBe('registered');
    expect(tr.sha256).toBe('26b0b6c9b50b1dadcedceffcf70e5ab1f2f75c1a37f6f9e2b33dd5ffa378c9cb');
    expect(tr.totalResults).toBe(19154);
    expect(tr.entryKeys).toEqual(['Afghanistan-Afghani', 'Albania-Lek', 'Algeria-Dinar']);
    expect(tr.sendJudge).toBe('ready'); expect(tr.baweiVerdict).toBe('pass');
    expect(tr.trueReadback).toBe('done');
    expect(tr.pendingItems.join('\n')).toContain('ecb-data-api');
    expect(gb.catalogState).toBe('registered');
    expect(gb.sha256).toBe('ae82a324480d386010f82c2b55eb9fb5be931fa7889d6bd8943c6addcf389fad');
    expect(gb.totalResults).toBeNull(); expect(gb.queryScopedCount).toBe(75734712);
    expect(gb.entryKeys).toEqual(['182368733', '1826325281', '2238275141']);
    expect(gb.sendJudge).toBe('ready'); expect(gb.baweiVerdict).toBe('pass');
    expect(gb.trueReadback).toBe('done');
    expect(gb.pendingItems.join('\n')).toContain('query-scoped');
    expect(gb.pendingItems.join('\n')).toContain('by-nc/4.0');
    expect(pc.catalogState).toBe('registered');
    expect(pc.sha256).toBe('2bc52ac0452b44d81e0cf57d4776b052f1b6db32a0f738f98abffe8a0b799798');
    expect(pc.bytes).toBe(661); expect(pc.totalResults).toBeNull();
    expect(pc.entryKeys).toEqual(['2244', '2519', '5793']);
    expect(pc.sendJudge).toBe('ready'); expect(pc.baweiVerdict).toBe('pass');
    expect(pc.trueReadback).toBe('done');
    expect(pc.pendingItems.join('\n')).toContain('Aspirin');
    expect(pc.pendingItems.join('\n')).toContain('许可已核受限');
    expect(fe.catalogState).toBe('registered'); expect(fe.totalResults).toBeNull();
    expect(fe.sha256).toBe('a692ea9a76f66ea3bab46fec671005356efc249098d7c8cb9e552b4f98a8d022');
    expect(fe.sendJudge).toBe('ready'); expect(fe.baweiVerdict).toBe('pass'); expect(fe.trueReadback).toBe('done');
    expect(fe.pendingItems.join('\n')).toContain('DR-4967-NJ');
    expect(eu.catalogState).toBe('registered'); expect(eu.totalResults).toBeNull();
    expect(eu.sha256).toBe('9c5cf68309ac62ecd71e61d88baf55ca4f85ef00e6cfe72775797fecb5ae7adf');
    expect(eu.entryKeys).toEqual(['DE', 'FR', 'IT']);
    expect(eu.sendJudge).toBe('ready'); expect(eu.baweiVerdict).toBe('pass'); expect(eu.trueReadback).toBe('done');
    expect(ct.catalogState).toBe('registered'); expect(ct.totalResults).toBe(617293);
    expect(ct.sha256).toBe('20d1cec7716f0bc1c1374e1babfc7e8b56b41f89407bf49eb1bac4ccbe8d6309');
    expect(ct.entryKeys).toEqual(['NCT07533435', 'NCT07697274', 'NCT05463133']);
    expect(ct.sendJudge).toBe('ready'); expect(ct.baweiVerdict).toBe('pass'); expect(ct.trueReadback).toBe('done');
    expect(of.catalogState).toBe('registered'); expect(of.totalResults).toBe(18237);
    expect(of.sha256).toBe('8d253cd1fdf14649f872affe4d03a767986e88543ba1d1e6d98f24932cdde55b');
    expect(of.entryKeys).toEqual(['D-0225-2027', 'D-0213-2027', 'D-0216-2027']);
    expect(of.sendJudge).toBe('ready'); expect(of.baweiVerdict).toBe('pass'); expect(of.trueReadback).toBe('done');
    expect(fr.catalogState).toBe('registered'); expect(fr.totalResults).toBeNull();
    expect(fr.sha256).toBe('f79e4ebd8746d4718bb8ee2a878ec616d092b1fa890d93b1ec2f847757acdd08');
    expect(fr.entryKeys).toEqual(['2026-26380', '2026-26379', '2026-26366']);
    expect(fr.sendJudge).toBe('ready'); expect(fr.baweiVerdict).toBe('pass'); expect(fr.trueReadback).toBe('done');
    expect(fr.pendingItems.join('\n')).toContain('totalResults=null');
    expect(lc.catalogState).toBe('registered'); expect(lc.totalResults).toBeNull(); expect(lc.queryScopedCount).toBe(108051);
    expect(lc.sha256).toBe('fd17716a8dad4318dcecc634d800e5567eb088f87ec54028cbb63bd484943ac1');
    expect(lc.sendJudge).toBe('ready'); expect(lc.baweiVerdict).toBe('pass'); expect(lc.trueReadback).toBe('done');
    expect(nw.catalogState).toBe('registered'); expect(nw.totalResults).toBeNull(); expect(nw.queryScopedCount).toBe(6);
    expect(nw.sha256).toBe('91e749cd9238ac6d2d34db7cc2923ae6e9ac1ff4c8d8e20c95a05ea7fc836b96');
    expect(nw.sendJudge).toBe('ready'); expect(nw.baweiVerdict).toBe('pass'); expect(nw.trueReadback).toBe('done');
    expect(bl.catalogState).toBe('registered'); expect(bl.totalResults).toBeNull(); expect(bl.queryScopedCount).toBe(23);
    expect(bl.sha256).toBe('9ea758c331e5a1843ff59ec19880b4e2bc4dce3b3b6e00b7d5bb99b5490b0449');
    expect(bl.sendJudge).toBe('ready'); expect(bl.baweiVerdict).toBe('pass'); expect(bl.trueReadback).toBe('done');
    expect(us.catalogState).toBe('registered'); expect(us.totalResults).toBeNull();
    expect(us.sha256).toBe('60574e439ede2acfce56db77dfc86ffeb4ec1b04bc683cfb3e1d86d3c9152cd7');
    expect(us.entryKeys).toEqual(['HT940216C0001', 'DEAC0494AL85000', 'DENA0003525']);
    expect(us.sendJudge).toBe('ready'); expect(us.baweiVerdict).toBe('pending'); expect(us.trueReadback).toBe('done');
    expect(us.pendingItems.join('\n')).toContain('totalResults=null');
    expect(na.catalogState).toBe('registered'); expect(na.totalResults).toBeNull(); expect(na.queryScopedCount).toBe(1522);
    expect(na.sha256).toBe('e37a4571ff3b81975ee35da9c9c7575b39942e7ef8a3bf6bd414c0b76dbad320');
    expect(na.entryKeys).toEqual(['jsc2007e034221', 'NHQ201907190152', 'NHQ201907180127']);
    expect(na.sendJudge).toBe('ready'); expect(na.baweiVerdict).toBe('pass'); expect(na.trueReadback).toBe('done');
    expect(no.catalogState).toBe('registered'); expect(no.totalResults).toBeNull(); expect(no.queryScopedCount).toBe(302);
    expect(no.sha256).toBe('2b93ee18629636acdff10568d4e1dfccdb6c15f74f87bdf26e4476bb482639a0');
    expect(no.entryKeys).toEqual(['1611400', '1612340', '1612401']);
    expect(no.sendJudge).toBe('ready'); expect(no.baweiVerdict).toBe('pass'); expect(no.trueReadback).toBe('done');
    expect(cd.catalogState).toBe('registered'); expect(cd.totalResults).toBe(10868);
    expect(cd.sha256).toBe('cd5d9b5dad12f5e25fbcd61ae460c9f4cda483322fefaa9dcaa1030560752be9');
    expect(cd.entryKeys).toEqual(['2017|All causes|United States', '2017|Heart disease|United States', '2017|Cancer|United States']);
    expect(cd.sendJudge).toBe('ready'); expect(cd.baweiVerdict).toBe('pass'); expect(cd.trueReadback).toBe('done');
    expect(cd.pendingItems.join('\n')).toContain('末年2017陈旧');
    expect(ep.catalogState).toBe('registered'); expect(ep.totalResults).toBeNull();
    expect(ep.sha256).toBe('458ba16cc145300d3b94f6cc3a3e8206c02def526ba0a73472de577e7cb33355');
    expect(ep.entryKeys).toEqual(['90001BCNCX935E5', '90001BLCRL1920R', '90001CSTML7006S']);
    expect(ep.sendJudge).toBe('ready'); expect(ep.baweiVerdict).toBe('pass'); expect(ep.trueReadback).toBe('done');
    expect(ep.pendingItems.join('\n')).toContain('commercialAll=false');
    expect(wh.catalogState).toBe('registered'); expect(wh.totalResults).toBeNull(); expect(wh.queryScopedCount).toBe(3099);
    expect(wh.sha256).toBe('f510b06795e768d800040b07c7374d65b9fb793c2f4cb7fb4d0b785c15feb04f');
    expect(wh.entryKeys).toEqual(['ABORTION_ADMISSIONS', 'Adult_curr_cig_smoking', 'Adult_curr_e-cig']);
    expect(wh.sendJudge).toBe('ready'); expect(wh.baweiVerdict).toBe('pass'); expect(wh.trueReadback).toBe('done');
    expect(wh.pendingItems.join('\n')).toContain('CC BY-NC-SA');
    expect(ca.catalogState).toBe('registered'); expect(ca.totalResults).toBeNull();
    expect(ca.sha256).toBe('d1cb9580c1b1187fce7ad45bb98c610f2e65e2e0da11bc232519e12f7d64862c');
    expect(ca.entryKeys).toEqual(['2026-12-24T16:30Z', '2026-12-24T17:00Z', '2026-12-24T17:30Z']);
    expect(ca.sendJudge).toBe('ready'); expect(ca.baweiVerdict).toBe('pass'); expect(ca.trueReadback).toBe('done');
    expect(ca.pendingItems.join('\n')).toContain('CC BY 4.0');
    expect(up.catalogState).toBe('registered'); expect(up.totalResults).toBeNull(); expect(up.queryScopedCount).toBe(20429);
    expect(up.sha256).toBe('9def41520b19dd6c513fff771dc8707fd6fa626d82e6cbe806b0ffcaa03bce55');
    expect(up.entryKeys).toEqual(['A0A0C5B5G6', 'A0A1B0GTW7', 'A0JNW5']);
    expect(up.sendJudge).toBe('ready'); expect(up.baweiVerdict).toBe('pass'); expect(up.trueReadback).toBe('done');
    expect(up.pendingItems.join('\n')).toContain('commercialAll=false');
    expect(nh.catalogState).toBe('registered'); expect(nh.totalResults).toBeNull(); expect(nh.queryScopedCount).toBe(195);
    expect(nh.sha256).toBe('9ede9a748f7f583ba2f9c9c598f10bceddfa96f0fb409e6068ee394e1a689380');
    expect(nh.entryKeys).toEqual(['440', '441', '442']);
    expect(nh.sendJudge).toBe('ready'); expect(nh.baweiVerdict).toBe('pending'); expect(nh.trueReadback).toBe('done');
    expect(nh.pendingItems.join('\n')).toContain('commercialAll=false');
    expect(off.catalogState).toBe('registered'); expect(off.totalResults).toBeNull(); expect(off.queryScopedCount).toBe(34894);
    expect(off.sha256).toBe('3154cf4ab9b94219e8f162e10fbbd03e6e1263b1ab62adf6d9a45871300357eb');
    expect(off.entryKeys).toEqual(['3046920029759', '3046920022606', '3046920022651']);
    expect(off.sendJudge).toBe('ready'); expect(off.baweiVerdict).toBe('pass'); expect(off.trueReadback).toBe('done');
    expect(off.pendingItems.join('\n')).toContain('ODbL');
    expect(cm.catalogState).toBe('registered'); expect(cm.totalResults).toBeNull(); expect(cm.queryScopedCount).toBe(41906);
    expect(cm.sha256).toBe('71180bbab8f3a979b79be5aed920bb3d16656eb59f028fea3aa5f2aff8ab6340');
    expect(cm.entryKeys).toEqual(['1915.534', '1922.1133', '1927.1984']);
    expect(cm.sendJudge).toBe('ready'); expect(cm.baweiVerdict).toBe('pass'); expect(cm.trueReadback).toBe('done');
    expect(cm.pendingItems.join('\n')).toContain('CC0');
    expect(it2.catalogState).toBe('registered'); expect(it2.totalResults).toBeNull();
    expect(it2.sha256).toBe('87413c9ec8bcfa17e7e2d035da4ee3c02ba7c00fc1c83b9496b443228771042d');
    expect(it2.entryKeys).toEqual(['1441133277', '1441164589', '1441164829']);
    expect(it2.sendJudge).toBe('ready'); expect(it2.baweiVerdict).toBe('pass'); expect(it2.trueReadback).toBe('done');
    expect(it2.pendingItems.join('\n')).toContain('commercialAll=false');
    expect(uk2.catalogState).toBe('registered'); expect(uk2.totalResults).toBeNull(); expect(uk2.queryScopedCount).toBe(44);
    expect(uk2.sha256).toBe('acadcb94f8caca3cc37a8d78a323df90a7993f4bc3a904c565f7fce267a4a0b7');
    expect(uk2.entryKeys).toEqual(['avon-and-somerset', 'bedfordshire', 'cambridgeshire']);
    expect(uk2.sendJudge).toBe('ready'); expect(uk2.baweiVerdict).toBe('pass'); expect(uk2.trueReadback).toBe('done');
    expect(uk2.pendingItems.join('\n')).toContain('Open Government Licence');
    expect(wd.catalogState).toBe('registered'); expect(wd.totalResults).toBeNull();
    expect(wd.sha256).toBe('8b32a8a16f12d652ed9b97a405849171cf2075971d56a2c89c0cc986a0e36281');
    expect(wd.entryKeys).toEqual(['Q937', 'Q2030894', 'Q2253683']);
    expect(wd.sendJudge).toBe('ready'); expect(wd.baweiVerdict).toBe('pass'); expect(wd.trueReadback).toBe('done');
    expect(wd.pendingItems.join('\n')).toContain('CC0');
    expect(gh.catalogState).toBe('registered'); expect(gh.totalResults).toBeNull(); expect(gh.queryScopedCount).toBe(92);
    expect(gh.sha256).toBe('2f95334b58f9f99e2d076c4c662dd93602365889986f3b52dd628e9cb575faee');
    expect(gh.entryKeys).toEqual(['morluto/rea', 'freeCodeCamp/freeCodeCamp', 'openclaw/openclaw']);
    expect(gh.sendJudge).toBe('ready'); expect(gh.baweiVerdict).toBe('pass'); expect(gh.trueReadback).toBe('done');
    expect(gh.pendingItems.join('\n')).toContain('commercialAll=false');
    expect(gu.catalogState).toBe('registered'); expect(gu.totalResults).toBeNull(); expect(gu.queryScopedCount).toBe(253);
    expect(gu.sha256).toBe('d699abfad684b428392302cd9f3fd32f3550ff11ede9e6870954e5ea9046dd2c');
    expect(gu.entryKeys).toEqual(['2026-12-25|Christmas Day', '2026-12-28|Boxing Day', "2027-01-01|New Year’s Day"]);
    expect(gu.sendJudge).toBe('ready'); expect(gu.baweiVerdict).toBe('pass'); expect(gu.trueReadback).toBe('done');
    expect(gu.pendingItems.join('\n')).toContain('OGL v3.0');
    expect(nv.catalogState).toBe('registered'); expect(nv.totalResults).toBeNull(); expect(nv.queryScopedCount).toBe(734);
    expect(nv.sha256).toBe('3c64630d2c0549cb51f1695efdd303c665259e9957c7a396ae300adbecf1f3fd');
    expect(nv.entryKeys).toEqual(['CVE-1999-0428', 'CVE-2000-0535', 'CVE-2001-1141']);
    expect(nv.sendJudge).toBe('ready'); expect(nv.baweiVerdict).toBe('pass'); expect(nv.trueReadback).toBe('done');
    expect(nv.pendingItems.join('\n')).toContain('commercialAll=true');
    expect(nom.catalogState).toBe('registered'); expect(nom.totalResults).toBeNull();
    expect(nom.sha256).toBe('b68352ab122d2ac47f00e0b6491198da725b49a2e466351dc9108fe193f3ee42');
    expect(nom.entryKeys).toEqual(['relation/7444', 'relation/71525', 'relation/115357']);
    expect(nom.sendJudge).toBe('ready'); expect(nom.baweiVerdict).toBe('pass'); expect(nom.trueReadback).toBe('done');
    expect(nom.pendingItems.join('\n')).toContain('commercialAll=false');
    expect(npm2.catalogState).toBe('registered'); expect(npm2.totalResults).toBeNull(); expect(npm2.queryScopedCount).toBe(580852);
    expect(npm2.sha256).toBe('260f29efe99675826285780be3cfd56036f625a5424d5316be73b33cdd90a27f');
    expect(npm2.entryKeys).toEqual(['react', 'react-is', 'react-router']);
    expect(npm2.sendJudge).toBe('ready'); expect(npm2.baweiVerdict).toBe('pass'); expect(npm2.trueReadback).toBe('done');
    expect(npm2.pendingItems.join('\n')).toContain('commercialAll=false');
    expect(ukp.catalogState).toBe('registered'); expect(ukp.totalResults).toBeNull(); expect(ukp.queryScopedCount).toBe(53);
    expect(ukp.sha256).toBe('38eaf504fe19de984ba204a91435cce821131b4af491b71edcc856b86d6156a8');
    expect(ukp.entryKeys).toEqual(['5368', '727', '4756']);
    expect(ukp.sendJudge).toBe('ready'); expect(ukp.baweiVerdict).toBe('pass'); expect(ukp.trueReadback).toBe('done');
    expect(ukp.pendingItems.join('\n')).toContain('Open Parliament Licence v3.0');
    expect(tfl2.catalogState).toBe('registered'); expect(tfl2.totalResults).toBeNull(); expect(tfl2.queryScopedCount).toBe(11);
    expect(tfl2.sha256).toBe('ab0aca4538fabb3cc3750928c7bc1500c280e9291d45802e8e10d4b2f0daafce');
    expect(tfl2.entryKeys).toEqual(['bakerloo', 'central', 'circle']);
    expect(tfl2.sendJudge).toBe('ready'); expect(tfl2.baweiVerdict).toBe('pass'); expect(tfl2.trueReadback).toBe('done');
    expect(tfl2.pendingItems.join('\n')).toContain('commercialAll=true');
    expect(ea2.catalogState).toBe('registered'); expect(ea2.totalResults).toBeNull();
    expect(ea2.sha256).toBe('b6bffd9fa797fcf585aa2e853bdee3410e64695d8ed8ab142b85c4d9d923ba6b');
    expect(ea2.entryKeys).toEqual(['111WATCHXH', '113WACT1B', '061WAF29Chertsey']);
    expect(ea2.sendJudge).toBe('ready'); expect(ea2.baweiVerdict).toBe('pass'); expect(ea2.trueReadback).toBe('done');
    expect(ea2.pendingItems.join('\n')).toContain('commercialAll=true');
    expect(fsa2.catalogState).toBe('registered'); expect(fsa2.totalResults).toBeNull(); expect(fsa2.queryScopedCount).toBe(140511);
    expect(fsa2.sha256).toBe('b508d835c581dee26fd2db8685c8d32780e7e52e1a1e9bf5c55a47b7ba9e6b35');
    expect(fsa2.entryKeys).toEqual(['1877875', '1750671', '1343953']);
    expect(fsa2.sendJudge).toBe('ready'); expect(fsa2.baweiVerdict).toBe('pass'); expect(fsa2.trueReadback).toBe('done');
    expect(fsa2.pendingItems.join('\n')).toContain('commercialAll=true');
    expect(ol2.catalogState).toBe('registered'); expect(ol2.totalResults).toBeNull(); expect(ol2.queryScopedCount).toBe(1135);
    expect(ol2.sha256).toBe('0509b1513c4952b71cb3799767a12ab8042b46cddee293bf87b408ebc3290a0e');
    expect(ol2.entryKeys).toEqual(['/works/OL27448W', '/works/OL27513W', '/works/OL27479W']);
    expect(ol2.sendJudge).toBe('ready'); expect(ol2.baweiVerdict).toBe('pass'); expect(ol2.trueReadback).toBe('done');
    expect(ol2.pendingItems.join('\n')).toContain('commercialAll=true');
    expect(ripe2.catalogState).toBe('registered'); expect(ripe2.totalResults).toBeNull(); expect(ripe2.queryScopedCount).toBe(8);
    expect(ripe2.sha256).toBe('9e260f20e8e1e6efb2351829b7589da0f2e3cde666cca759aa90c7f0cdaed90d');
    expect(ripe2.entryKeys).toEqual(['2a13:27c0::/44', '193.0.12.0/23', '193.0.20.0/23']);
    expect(ripe2.sendJudge).toBe('ready'); expect(ripe2.baweiVerdict).toBe('pass'); expect(ripe2.trueReadback).toBe('done');
    expect(ripe2.pendingItems.join('\n')).toContain('commercialAll=false');
    expect(cg2.catalogState).toBe('registered'); expect(cg2.totalResults).toBeNull();
    expect(cg2.sha256).toBe('4194087cc327322b15a1742ad512ac8f7b27aa55c500133b9707745603e69f38');
    expect(cg2.entryKeys).toEqual(['bitcoin', 'ethereum', 'solana']);
    expect(cg2.sendJudge).toBe('ready'); expect(cg2.baweiVerdict).toBe('pass'); expect(cg2.trueReadback).toBe('done');
    expect(cg2.pendingItems.join('\n')).toContain('commercialAll=false');
    expect(wm2.catalogState).toBe('registered'); expect(wm2.totalResults).toBeNull(); expect(wm2.queryScopedCount).toBe(1000);
    expect(wm2.sha256).toBe('e95150c7bb7933a9ac76e2af8c138af7c518d58b5b5f263d27d72dfbf1a1853e');
    expect(wm2.entryKeys).toEqual(['Clint_Eastwood', 'Main_Page', 'Clint_Eastwood_filmography']);
    expect(wm2.sendJudge).toBe('ready'); expect(wm2.baweiVerdict).toBe('pass'); expect(wm2.trueReadback).toBe('done');
    expect(wm2.pendingItems.join('\n')).toContain('commercialAll=true');
    expect(met2.catalogState).toBe('registered'); expect(met2.totalResults).toBeNull(); expect(met2.queryScopedCount).toBe(84);
    expect(met2.sha256).toBe('b661f6b4aed6c47d8c1432b3e1bb490e64bd2a8ee24302416fe3c668bcf5b8e0');
    expect(met2.entryKeys).toEqual(['2026-12-24T20:00:00Z', '2026-12-24T21:00:00Z', '2026-12-24T22:00:00Z']);
    expect(met2.sendJudge).toBe('ready'); expect(met2.baweiVerdict).toBe('pass'); expect(met2.trueReadback).toBe('done');
    expect(met2.pendingItems.join('\n')).toContain('commercialAll=true');
    expect(mlb2.catalogState).toBe('registered'); expect(mlb2.totalResults).toBeNull(); expect(mlb2.queryScopedCount).toBe(30);
    expect(mlb2.sha256).toBe('bb09edbe7653b80830433a0b0ab8a29cf82ec005cff2936bdc408c6e28a0b49e');
    expect(mlb2.entryKeys).toEqual(['133', '134', '135']);
    expect(mlb2.sendJudge).toBe('ready'); expect(mlb2.baweiVerdict).toBe('pass'); expect(mlb2.trueReadback).toBe('done');
    expect(mlb2.pendingItems.join('\n')).toContain('commercialAll=false');
    expect(awc2.catalogState).toBe('registered'); expect(awc2.totalResults).toBeNull(); expect(awc2.queryScopedCount).toBeUndefined();
    expect(awc2.sha256).toBe('d78564a8ebf9d0020587591452e76a7f364ca0b8eddbe76a8e1a635d6ec0d602');
    expect(awc2.entryKeys).toEqual(['KJFK', 'KLAX', 'KORD']);
    expect(awc2.sendJudge).toBe('ready'); expect(awc2.baweiVerdict).toBe('pass'); expect(awc2.trueReadback).toBe('done');
    expect(awc2.pendingItems.join('\n')).toContain('commercialAll=true');
    // 真接线扩接第一批48-57门逐门对账
    expect(crates2.catalogState).toBe('registered'); expect(crates2.totalResults).toBe(423264);
    expect(crates2.sha256).toBe('7b9b483fc79014caca617615880fc8f311e0ca761f84f73415dcf48fa6c8a7a1');
    expect(crates2.entryKeys).toEqual(['hashbrown', 'syn', 'getrandom']);
    expect(crates2.sendJudge).toBe('ready'); expect(crates2.baweiVerdict).toBe('pass'); expect(crates2.trueReadback).toBe('done');
    expect(crates2.pendingItems.join('\n')).toContain('commercialAll=false');
    expect(inat2.catalogState).toBe('registered'); expect(inat2.totalResults).toBeNull(); expect(inat2.queryScopedCount).toBe(27583);
    expect(inat2.sha256).toBe('c806aff7e39a871d49d562253c8bdaba0b840a5e1bd1024477c06b086dbe770b');
    expect(inat2.entryKeys).toEqual(['421651082', '421649740', '421638747']);
    expect(inat2.sendJudge).toBe('ready'); expect(inat2.baweiVerdict).toBe('pass'); expect(inat2.trueReadback).toBe('done');
    expect(inat2.pendingItems.join('\n')).toContain('commercialAll=false');
    expect(chembl2.catalogState).toBe('registered'); expect(chembl2.totalResults).toBe(2921148);
    expect(chembl2.sha256).toBe('9e12aff08356d5a7737fc963fadfab7d9c98d404b4789d45a8878ca0e0e62030');
    expect(chembl2.entryKeys).toEqual(['CHEMBL6329', 'CHEMBL6328', 'CHEMBL265667']);
    expect(chembl2.sendJudge).toBe('ready'); expect(chembl2.baweiVerdict).toBe('pass'); expect(chembl2.trueReadback).toBe('done');
    expect(chembl2.pendingItems.join('\n')).toContain('commercialAll=false');
    expect(datacite2.catalogState).toBe('registered'); expect(datacite2.totalResults).toBeNull(); expect(datacite2.queryScopedCount).toBe(656047);
    expect(datacite2.sha256).toBe('f60dbfee8ba79d9987fc4d049bfb8efeb95f660ef5e6bac0b7bdcd47b24f5e7c');
    expect(datacite2.entryKeys[0]).toBe('10.57760/sciencedb.j00001.00924'); expect(datacite2.entryKeys).toHaveLength(3);
    expect(datacite2.sendJudge).toBe('ready'); expect(datacite2.baweiVerdict).toBe('pass'); expect(datacite2.trueReadback).toBe('done');
    expect(datacite2.pendingItems.join('\n')).toContain('commercialAll=true');
    expect(gleif2.catalogState).toBe('registered'); expect(gleif2.totalResults).toBe(3540294);
    expect(gleif2.sha256).toBe('7b8de7845df07b7541e270a6df105290e35a105c0a4d3b2cf7174a26afc74e05');
    expect(gleif2.entryKeys[0]).toBe('98450085DF85793E7329'); expect(gleif2.entryKeys).toHaveLength(3);
    expect(gleif2.sendJudge).toBe('ready'); expect(gleif2.baweiVerdict).toBe('pass'); expect(gleif2.trueReadback).toBe('done');
    expect(gleif2.pendingItems.join('\n')).toContain('commercialAll=true');
    expect(orcid2.catalogState).toBe('registered'); expect(orcid2.totalResults).toBeNull(); expect(orcid2.queryScopedCount).toBe(55584);
    expect(orcid2.sha256).toBe('61f39fe5f8f0ce3becba83b64fb9f94a702624a81e17b8be42cfb987ef92da50');
    expect(orcid2.entryKeys[0]).toBe('0000-0002-0541-9578'); expect(orcid2.entryKeys).toHaveLength(3);
    expect(orcid2.sendJudge).toBe('ready'); expect(orcid2.baweiVerdict).toBe('pass'); expect(orcid2.trueReadback).toBe('done');
    expect(orcid2.pendingItems.join('\n')).toContain('commercialAll=true');
    expect(ia2.catalogState).toBe('registered'); expect(ia2.totalResults).toBeNull(); expect(ia2.queryScopedCount).toBe(26095808);
    expect(ia2.sha256).toBe('a5116efb2cb4777b71f3e0d6d471006854e70dce7c16697fcb4e188ea6215ddd');
    expect(ia2.entryKeys[0]).toBe('tapas-io-216617-medical-high-school'); expect(ia2.entryKeys).toHaveLength(3);
    expect(ia2.sendJudge).toBe('ready'); expect(ia2.baweiVerdict).toBe('pass'); expect(ia2.trueReadback).toBe('done');
    expect(ia2.pendingItems.join('\n')).toContain('commercialAll=false');
    expect(doaj2.catalogState).toBe('registered'); expect(doaj2.totalResults).toBeNull(); expect(doaj2.queryScopedCount).toBe(60686);
    expect(doaj2.sha256).toBe('23aab9a37046161871e194a0b4107ac4ef9541c79752019e73a2b166ebe6aba0');
    expect(doaj2.entryKeys[0]).toBe('0001461d7b4c44d09f88e19085a321e8'); expect(doaj2.entryKeys).toHaveLength(3);
    expect(doaj2.sendJudge).toBe('ready'); expect(doaj2.baweiVerdict).toBe('pass'); expect(doaj2.trueReadback).toBe('done');
    expect(doaj2.pendingItems.join('\n')).toContain('commercialAll=true');
    expect(ror2.catalogState).toBe('registered'); expect(ror2.totalResults).toBeNull(); expect(ror2.queryScopedCount).toBe(602);
    expect(ror2.sha256).toBe('6eb090e1a41c342786e5c8eb9d196a28656fdc13883748071acceb5da24d60b9');
    expect(ror2.entryKeys[0]).toBe('https://ror.org/009tnsj43'); expect(ror2.entryKeys).toHaveLength(3);
    expect(ror2.sendJudge).toBe('ready'); expect(ror2.baweiVerdict).toBe('pass'); expect(ror2.trueReadback).toBe('done');
    expect(ror2.pendingItems.join('\n')).toContain('commercialAll=true');
    expect(hdx2.catalogState).toBe('registered'); expect(hdx2.totalResults).toBeNull(); expect(hdx2.queryScopedCount).toBe(2988);
    expect(hdx2.sha256).toBe('0893d516b8a0e518ab8e6fd9d60da9a380e5ba40f77fd70dc4c43464d540799a');
    expect(hdx2.entryKeys[0]).toBe('dc9f2ca4-8b62-4747-89b1-db426ce617a0'); expect(hdx2.entryKeys).toHaveLength(3);
    expect(hdx2.sendJudge).toBe('ready'); expect(hdx2.baweiVerdict).toBe('pass'); expect(hdx2.trueReadback).toBe('done');
    expect(hdx2.pendingItems.join('\n')).toContain('commercialAll=false');
    // 真接线扩接第二批58-67门逐门对账
    expect(adviceslip2.catalogState).toBe('registered'); expect(adviceslip2.totalResults).toBeNull(); expect(adviceslip2.queryScopedCount).toBe(11);
    expect(adviceslip2.sha256).toBe('5a8a900e672d9b374a0aeb92b8ca9c535ea2aebd51b240caee4b9933b3b7636b');
    expect(adviceslip2.entryKeys[0]).toBe('14'); expect(adviceslip2.entryKeys).toHaveLength(3);
    expect(adviceslip2.sendJudge).toBe('ready'); expect(adviceslip2.baweiVerdict).toBe('pass'); expect(adviceslip2.trueReadback).toBe('done');
    expect(adviceslip2.pendingItems.join('\n')).toContain('commercialAll=false');
    expect(agify2.catalogState).toBe('registered'); expect(agify2.totalResults).toBeNull(); expect(agify2.queryScopedCount).toBeUndefined();
    expect(agify2.sha256).toBe('e75cbe7c881eee9c69232224f4af582c8c25312b6eac528189c1167d821a4c45');
    expect(agify2.entryKeys[0]).toBe('michael'); expect(agify2.entryKeys).toHaveLength(3);
    expect(agify2.sendJudge).toBe('ready'); expect(agify2.baweiVerdict).toBe('pass'); expect(agify2.trueReadback).toBe('done');
    expect(agify2.pendingItems.join('\n')).toContain('commercialAll=false');
    expect(archlinux2.catalogState).toBe('registered'); expect(archlinux2.totalResults).toBeNull(); expect(archlinux2.queryScopedCount).toBe(2410);
    expect(archlinux2.sha256).toBe('2e4ff4a58e701bad5caf79853ca212ace72b5916c1236f7aa5302b611325f14e');
    expect(archlinux2.entryKeys[0]).toBe('accerciser:3.50.0'); expect(archlinux2.entryKeys).toHaveLength(3);
    expect(archlinux2.sendJudge).toBe('ready'); expect(archlinux2.baweiVerdict).toBe('pass'); expect(archlinux2.trueReadback).toBe('done');
    expect(archlinux2.pendingItems.join('\n')).toContain('commercialAll=false');
    expect(artic2.catalogState).toBe('registered'); expect(artic2.totalResults).toBe(133668);
    expect(artic2.sha256).toBe('397f31075bfbd622c0ce6615ce431cd940cceccfb3b3540f40c8d4ae1569bfe0');
    expect(artic2.entryKeys[0]).toBe('102472'); expect(artic2.entryKeys).toHaveLength(3);
    expect(artic2.sendJudge).toBe('ready'); expect(artic2.baweiVerdict).toBe('pass'); expect(artic2.trueReadback).toBe('done');
    expect(artic2.pendingItems.join('\n')).toContain('commercialAll=true');
    expect(biorxiv2.catalogState).toBe('registered'); expect(biorxiv2.totalResults).toBeNull(); expect(biorxiv2.queryScopedCount).toBe(1016);
    expect(biorxiv2.sha256).toBe('d25215a678a24d3f73697d80cc4759c47540d760040d1db73af1846e06f861d8');
    expect(biorxiv2.entryKeys[0]).toBe('10.64898/2026.12.18.775001:cc_by'); expect(biorxiv2.entryKeys).toHaveLength(3);
    expect(biorxiv2.sendJudge).toBe('ready'); expect(biorxiv2.baweiVerdict).toBe('pass'); expect(biorxiv2.trueReadback).toBe('done');
    expect(biorxiv2.pendingItems.join('\n')).toContain('commercialAll=false');
    expect(bitbucket2.catalogState).toBe('registered'); expect(bitbucket2.totalResults).toBeNull(); expect(bitbucket2.queryScopedCount).toBe(406);
    expect(bitbucket2.sha256).toBe('6aae7da8b57a75cf7de3ddcdd8691ac4f768238b63ec794fad77041964e1a7a7');
    expect(bitbucket2.entryKeys[0]).toBe('atlassian/atlassian-event'); expect(bitbucket2.entryKeys).toHaveLength(3);
    expect(bitbucket2.sendJudge).toBe('ready'); expect(bitbucket2.baweiVerdict).toBe('pass'); expect(bitbucket2.trueReadback).toBe('done');
    expect(bitbucket2.pendingItems.join('\n')).toContain('commercialAll=false');
    expect(brightsky2.catalogState).toBe('registered'); expect(brightsky2.totalResults).toBeNull(); expect(brightsky2.queryScopedCount).toBeUndefined();
    expect(brightsky2.sha256).toBe('3d9e3d5f2a6967a489396119c19bd2c7584ee638d7eb4c48cc198d3a97bbf90f');
    expect(brightsky2.entryKeys[0]).toBe('348520'); expect(brightsky2.entryKeys).toHaveLength(3);
    expect(brightsky2.sendJudge).toBe('ready'); expect(brightsky2.baweiVerdict).toBe('pass'); expect(brightsky2.trueReadback).toBe('done');
    expect(brightsky2.pendingItems.join('\n')).toContain('commercialAll=true');
    expect(canadaopendata2.catalogState).toBe('registered'); expect(canadaopendata2.totalResults).toBeNull(); expect(canadaopendata2.queryScopedCount).toBe(2912);
    expect(canadaopendata2.sha256).toBe('015ff73ae887832719a00174998bbbfcd134e7e526f2ab2be7dd37a35d889bbe');
    expect(canadaopendata2.entryKeys[0]).toBe('09ffaeb5-ec8f-5bb5-bdcb-3436ccf26f58'); expect(canadaopendata2.entryKeys).toHaveLength(3);
    expect(canadaopendata2.sendJudge).toBe('ready'); expect(canadaopendata2.baweiVerdict).toBe('pass'); expect(canadaopendata2.trueReadback).toBe('done');
    expect(canadaopendata2.pendingItems.join('\n')).toContain('commercialAll=true');
    expect(catalogueoflife2.catalogState).toBe('registered'); expect(catalogueoflife2.totalResults).toBe(65722);
    expect(catalogueoflife2.sha256).toBe('ac86b0277c3204257c70e970aaf22e5ca77510ca2dc451fbf063d974f487c2f1');
    expect(catalogueoflife2.entryKeys[0]).toBe('3'); expect(catalogueoflife2.entryKeys).toHaveLength(3);
    expect(catalogueoflife2.sendJudge).toBe('ready'); expect(catalogueoflife2.baweiVerdict).toBe('pass'); expect(catalogueoflife2.trueReadback).toBe('done');
    expect(catalogueoflife2.pendingItems.join('\n')).toContain('commercialAll=false');
    expect(catfact2.catalogState).toBe('registered'); expect(catfact2.totalResults).toBe(98);
    expect(catfact2.sha256).toBe('13503094c85817ec1571ff149ec98f6bcd11bd0cb5ebca6edf49107a9b2d50ce');
    expect(catfact2.entryKeys[0]).toBe('Abyssinian'); expect(catfact2.entryKeys).toHaveLength(3);
    expect(catfact2.sendJudge).toBe('ready'); expect(catfact2.baweiVerdict).toBe('pass'); expect(catfact2.trueReadback).toBe('done');
    expect(catfact2.pendingItems.join('\n')).toContain('commercialAll=false');
    expect(celestrak2.catalogState).toBe('registered'); expect(celestrak2.totalResults).toBeNull(); expect(celestrak2.queryScopedCount).toBe(17);
    expect(celestrak2.sha256).toBe('e5f2709fb8c25a03c54ded04d3c7d4c4a25f81c0f263ece4efd820990beacaeb');
    expect(celestrak2.entryKeys[0]).toBe('25544:ISS (ZARYA)'); expect(celestrak2.entryKeys).toHaveLength(3);
    expect(celestrak2.sendJudge).toBe('ready'); expect(celestrak2.baweiVerdict).toBe('pass'); expect(celestrak2.trueReadback).toBe('done');
    expect(celestrak2.pendingItems.join('\n')).toContain('commercialAll=false');
    expect(cern2.catalogState).toBe('registered'); expect(cern2.totalResults).toBe(82446);
    expect(cern2.sha256).toBe('da45d1c9cc9dfeaa28bfd51fd5222a9bc87a3aaab233ce85a2c0d1fb0bd30107');
    expect(cern2.entryKeys[0]).toBe('1120'); expect(cern2.entryKeys).toHaveLength(3);
    expect(cern2.sendJudge).toBe('ready'); expect(cern2.baweiVerdict).toBe('pass'); expect(cern2.trueReadback).toBe('done');
    expect(cern2.pendingItems.join('\n')).toContain('commercialAll=false');
    expect(cfpb2.catalogState).toBe('registered'); expect(cfpb2.totalResults).toBeNull(); expect(cfpb2.queryScopedCount).toBe(802030);
    expect(cfpb2.sha256).toBe('9e6b5901cfd813424d8e45d2037276c286b5e8aa71ed37ea72380b1dfea5b3b8');
    expect(cfpb2.entryKeys[0]).toBe('8932218'); expect(cfpb2.entryKeys).toHaveLength(3);
    expect(cfpb2.sendJudge).toBe('ready'); expect(cfpb2.baweiVerdict).toBe('pass'); expect(cfpb2.trueReadback).toBe('done');
    expect(cfpb2.pendingItems.join('\n')).toContain('commercialAll=false');
    expect(chesscom2.catalogState).toBe('registered'); expect(chesscom2.totalResults).toBeNull(); expect(chesscom2.queryScopedCount).toBe(50);
    expect(chesscom2.sha256).toBe('e6db84c48aa14342d430e72ffbd0369f3e197485256eb3fa2dde2dc58717c061');
    expect(chesscom2.entryKeys[0]).toBe('626950192:rank1'); expect(chesscom2.entryKeys).toHaveLength(3);
    expect(chesscom2.sendJudge).toBe('ready'); expect(chesscom2.baweiVerdict).toBe('pass'); expect(chesscom2.trueReadback).toBe('done');
    expect(chesscom2.pendingItems.join('\n')).toContain('commercialAll=false');
    expect(chucknorris2.catalogState).toBe('registered'); expect(chucknorris2.totalResults).toBeNull(); expect(chucknorris2.queryScopedCount).toBeUndefined();
    expect(chucknorris2.sha256).toBe('c5d589286ca4292b1945e60ad0dab5a05c1c9bc2bd28d4d3bd05e62eb4cc1623');
    expect(chucknorris2.entryKeys[0]).toBe('animal'); expect(chucknorris2.entryKeys).toHaveLength(3);
    expect(chucknorris2.sendJudge).toBe('ready'); expect(chucknorris2.baweiVerdict).toBe('pass'); expect(chucknorris2.trueReadback).toBe('done');
    expect(chucknorris2.pendingItems.join('\n')).toContain('commercialAll=false');
    expect(cisa2.catalogState).toBe('registered'); expect(cisa2.totalResults).toBe(1867);
    expect(cisa2.sha256).toBe('a3f9e35384b410faf0a31248ec922163be10495022af76ba2086c2890a20ca4b');
    expect(cisa2.entryKeys[0]).toBe('CVE-2026-156442'); expect(cisa2.entryKeys).toHaveLength(3);
    expect(cisa2.sendJudge).toBe('ready'); expect(cisa2.baweiVerdict).toBe('pass'); expect(cisa2.trueReadback).toBe('done');
    expect(cisa2.pendingItems.join('\n')).toContain('commercialAll=false');
    expect(citybikes2.catalogState).toBe('registered'); expect(citybikes2.totalResults).toBe(753);
    expect(citybikes2.sha256).toBe('34d0cb9cc3720119c10446f1483db9c5795b266f06363bf663377607ca4dc26a');
    expect(citybikes2.entryKeys[0]).toBe('abu-dhabi-careem-bike'); expect(citybikes2.entryKeys).toHaveLength(3);
    expect(citybikes2.sendJudge).toBe('ready'); expect(citybikes2.baweiVerdict).toBe('pass'); expect(citybikes2.trueReadback).toBe('done');
    expect(citybikes2.pendingItems.join('\n')).toContain('commercialAll=false');
    expect(clinicaltables2.catalogState).toBe('registered'); expect(clinicaltables2.totalResults).toBeNull(); expect(clinicaltables2.queryScopedCount).toBe(15);
    expect(clinicaltables2.sha256).toBe('b52e4fdff87ee6996130ae2f2fc45afe2d42750eef134caab76e99cebcdc35e5');
    expect(clinicaltables2.entryKeys[0]).toBe('Aspirin (Oral Pill)'); expect(clinicaltables2.entryKeys).toHaveLength(3);
    expect(clinicaltables2.sendJudge).toBe('ready'); expect(clinicaltables2.baweiVerdict).toBe('pass'); expect(clinicaltables2.trueReadback).toBe('done');
    expect(clinicaltables2.pendingItems.join('\n')).toContain('commercialAll=false');
    expect(cms2.catalogState).toBe('registered'); expect(cms2.totalResults).toBe(239);
    expect(cms2.sha256).toBe('40506c37099ffbf7d8f57e68a23dd91a6c16cdb264fc97015ffd44a28c375aa4');
    expect(cms2.entryKeys[0]).toBe('23ew-n7w9'); expect(cms2.entryKeys).toHaveLength(3);
    expect(cms2.sendJudge).toBe('ready'); expect(cms2.baweiVerdict).toBe('pass'); expect(cms2.trueReadback).toBe('done');
    expect(cms2.pendingItems.join('\n')).toContain('commercialAll=false');
    expect(codeforces2.catalogState).toBe('registered'); expect(codeforces2.totalResults).toBeNull(); expect(codeforces2.queryScopedCount).toBe(2185);
    expect(codeforces2.sha256).toBe('bf4358e016b555378d5e13b959d1031ca5ef4b019ca487597841acdb8de8e70d');
    expect(codeforces2.entryKeys[0]).toBe('2307:Codeforces Round (Div. 2)'); expect(codeforces2.entryKeys).toHaveLength(3);
    expect(codeforces2.sendJudge).toBe('ready'); expect(codeforces2.baweiVerdict).toBe('pass'); expect(codeforces2.trueReadback).toBe('done');
    expect(codeforces2.pendingItems.join('\n')).toContain('commercialAll=false');
    expect(coinbase2.catalogState).toBe('registered'); expect(coinbase2.totalResults).toBeNull(); expect(coinbase2.queryScopedCount).toBeUndefined();
    expect(coinbase2.sha256).toBe('bff49f95981439eeab4ded6cd1549e73ceb8b3f2b93246beeb15f5a62be8c9c4');
    expect(coinbase2.entryKeys[0]).toBe('AED:United Arab Emirates Dirham'); expect(coinbase2.entryKeys).toHaveLength(3);
    expect(coinbase2.sendJudge).toBe('ready'); expect(coinbase2.baweiVerdict).toBe('pass'); expect(coinbase2.trueReadback).toBe('done');
    expect(coinbase2.pendingItems.join('\n')).toContain('commercialAll=false');
    expect(coinpaprika2.catalogState).toBe('registered'); expect(coinpaprika2.totalResults).toBeNull(); expect(coinpaprika2.queryScopedCount).toBeUndefined();
    expect(coinpaprika2.sha256).toBe('15ec40b14e25f8aee7dfb44adbb76450e794025e04f142dd466637aa2e4481c9');
    expect(coinpaprika2.entryKeys[0]).toBe('btc-bitcoin'); expect(coinpaprika2.entryKeys).toHaveLength(3);
    expect(coinpaprika2.sendJudge).toBe('ready'); expect(coinpaprika2.baweiVerdict).toBe('pass'); expect(coinpaprika2.trueReadback).toBe('done');
    expect(coinpaprika2.pendingItems.join('\n')).toContain('commercialAll=false');
    expect(dailymed2.catalogState).toBe('registered'); expect(dailymed2.totalResults).toBe(159025);
    expect(dailymed2.sha256).toBe('9e4b2020259879e0f01f417c19b4ba3a8b6e34f37b5e44cefce649281c752f59');
    expect(dailymed2.entryKeys[0]).toBe('034d0459-2721-48a2-a240-007a84106536'); expect(dailymed2.entryKeys).toHaveLength(3);
    expect(dailymed2.sendJudge).toBe('ready'); expect(dailymed2.baweiVerdict).toBe('pass'); expect(dailymed2.trueReadback).toBe('done');
    expect(dailymed2.pendingItems.join('\n')).toContain('commercialAll=false');
    expect(datagouvfr2.catalogState).toBe('registered'); expect(datagouvfr2.totalResults).toBe(78317);
    expect(datagouvfr2.sha256).toBe('e47cf41fa906037de006534c0dfc89f2f43fe73a1ea4db58a6349de05025ad1c');
    expect(datagouvfr2.entryKeys[0]).toBe('6b2db5564c31c87fcdd6e3bc'); expect(datagouvfr2.entryKeys).toHaveLength(3);
    expect(datagouvfr2.sendJudge).toBe('ready'); expect(datagouvfr2.baweiVerdict).toBe('pass'); expect(datagouvfr2.trueReadback).toBe('done');
    expect(datagouvfr2.pendingItems.join('\n')).toContain('commercialAll=false');
    expect(datagovsg2.catalogState).toBe('registered'); expect(datagovsg2.totalResults).toBeNull(); expect(datagovsg2.queryScopedCount).toBeUndefined();
    expect(datagovsg2.sha256).toBe('ff1272e7a934c68e8d6f01dde9a2b0a10ad7f38f6c472500500e67c98e6e2ad8');
    expect(datagovsg2.entryKeys[0]).toBe('S109:28.9'); expect(datagovsg2.entryKeys).toHaveLength(3);
    expect(datagovsg2.sendJudge).toBe('ready'); expect(datagovsg2.baweiVerdict).toBe('pass'); expect(datagovsg2.trueReadback).toBe('done');
    expect(datagovsg2.pendingItems.join('\n')).toContain('commercialAll=false');
    expect(datagovuk2.catalogState).toBe('registered'); expect(datagovuk2.totalResults).toBeNull(); expect(datagovuk2.queryScopedCount).toBe(5819);
    expect(datagovuk2.sha256).toBe('2a1daefc86204ef9cb9524a631efc8dd024afc425b3d3605e975ba6cf2ae842c');
    expect(datagovuk2.entryKeys[0]).toBe('climate-resilience-documents'); expect(datagovuk2.entryKeys).toHaveLength(3);
    expect(datagovuk2.sendJudge).toBe('ready'); expect(datagovuk2.baweiVerdict).toBe('pass'); expect(datagovuk2.trueReadback).toBe('done');
    expect(datagovuk2.pendingItems.join('\n')).toContain('commercialAll=false');
    expect(datamuse2.catalogState).toBe('registered'); expect(datamuse2.totalResults).toBeNull(); expect(datamuse2.queryScopedCount).toBeUndefined();
    expect(datamuse2.sha256).toBe('8539de26eb131891b85d3182b9aca61bb1364f01d330a38e4eac11a4616cb788');
    expect(datamuse2.entryKeys[0]).toBe('clime'); expect(datamuse2.entryKeys).toHaveLength(3);
    expect(datamuse2.sendJudge).toBe('ready'); expect(datamuse2.baweiVerdict).toBe('pass'); expect(datamuse2.trueReadback).toBe('done');
    expect(datamuse2.pendingItems.join('\n')).toContain('commercialAll=false');
    expect(dbnomics2.catalogState).toBe('registered'); expect(dbnomics2.totalResults).toBeNull(); expect(dbnomics2.queryScopedCount).toBe(329);
    expect(dbnomics2.sha256).toBe('7490391f341e22674057cdcfdc7ca8f7d184ab0e98799e1bde9039569748a20a');
    expect(dbnomics2.entryKeys[0]).toBe('Eurostat/ef_rd_man'); expect(dbnomics2.entryKeys).toHaveLength(3);
    expect(dbnomics2.sendJudge).toBe('ready'); expect(dbnomics2.baweiVerdict).toBe('pass'); expect(dbnomics2.trueReadback).toBe('done');
    expect(dbnomics2.pendingItems.join('\n')).toContain('commercialAll=false');
    expect(dbpedia2.catalogState).toBe('registered'); expect(dbpedia2.totalResults).toBeNull(); expect(dbpedia2.queryScopedCount).toBeUndefined();
    expect(dbpedia2.sha256).toBe('2cfb7e34cf8c66171ae10a05021bd7c091e4edaee1cfe3ae6614e97221ea9336');
    expect(dbpedia2.entryKeys[0]).toBe('http://dbpedia.org/resource/Euroea_in_Phoenicia'); expect(dbpedia2.entryKeys).toHaveLength(3);
    expect(dbpedia2.sendJudge).toBe('ready'); expect(dbpedia2.baweiVerdict).toBe('pass'); expect(dbpedia2.trueReadback).toBe('done');
    expect(dbpedia2.pendingItems.join('\n')).toContain('commercialAll=false');
    expect(deezer2.catalogState).toBe('registered'); expect(deezer2.totalResults).toBeNull(); expect(deezer2.queryScopedCount).toBe(298);
    expect(deezer2.sha256).toBe('e1e1ce0a95d1050a69146d4d8d8a0a6f337a27322d04252b98096d3680a70a46');
    expect(deezer2.entryKeys[0]).toBe('2559076992'); expect(deezer2.entryKeys).toHaveLength(3);
    expect(deezer2.sendJudge).toBe('ready'); expect(deezer2.baweiVerdict).toBe('pass'); expect(deezer2.trueReadback).toBe('done');
    expect(deezer2.pendingItems.join('\n')).toContain('commercialAll=false');
    expect(defillama2.catalogState).toBe('registered'); expect(defillama2.totalResults).toBeNull(); expect(defillama2.queryScopedCount).toBeUndefined();
    expect(defillama2.sha256).toBe('d6e9b95b4bc61747786bae2c4f7a4536fc8d6b21e17dc332a78089560c3e2479');
    expect(defillama2.entryKeys[0]).toBe('Moonbeam'); expect(defillama2.entryKeys).toHaveLength(3);
    expect(defillama2.sendJudge).toBe('ready'); expect(defillama2.baweiVerdict).toBe('pass'); expect(defillama2.trueReadback).toBe('done');
    expect(defillama2.pendingItems.join('\n')).toContain('commercialAll=false');
    expect(devto2.catalogState).toBe('registered'); expect(devto2.totalResults).toBeNull(); expect(devto2.queryScopedCount).toBeUndefined();
    expect(devto2.sha256).toBe('f0a341b7b9a0cdcec122203619234eabbd22dba86ca1f9c916ecc2b5e5e93102');
    expect(devto2.entryKeys[0]).toBe('5331622:188'); expect(devto2.entryKeys).toHaveLength(3);
    expect(devto2.sendJudge).toBe('ready'); expect(devto2.baweiVerdict).toBe('pass'); expect(devto2.trueReadback).toBe('done');
    expect(devto2.pendingItems.join('\n')).toContain('commercialAll=false');
    expect(dictionaryapi2.catalogState).toBe('registered'); expect(dictionaryapi2.totalResults).toBeNull(); expect(dictionaryapi2.queryScopedCount).toBe(5);
    expect(dictionaryapi2.sha256).toBe('8bf1deef720c3d406bee7cfb42820ec4f077e143df43227b6f349b7a09cc9f7b');
    expect(dictionaryapi2.entryKeys[0]).toBe('set:verb'); expect(dictionaryapi2.entryKeys).toHaveLength(3);
    expect(dictionaryapi2.sendJudge).toBe('ready'); expect(dictionaryapi2.baweiVerdict).toBe('pass'); expect(dictionaryapi2.trueReadback).toBe('done');
    expect(dictionaryapi2.pendingItems.join('\n')).toContain('commercialAll=false');
    expect(digimon2.catalogState).toBe('registered'); expect(digimon2.totalResults).toBeNull(); expect(digimon2.queryScopedCount).toBeUndefined();
    expect(digimon2.sha256).toBe('0ba18a6e1cf751cf7c5a7a5d1bd94697781716013289dedd5dbc7a1ca2a475b7');
    expect(digimon2.entryKeys[0]).toBe('Koromon'); expect(digimon2.entryKeys).toHaveLength(3);
    expect(digimon2.sendJudge).toBe('ready'); expect(digimon2.baweiVerdict).toBe('pass'); expect(digimon2.trueReadback).toBe('done');
    expect(digimon2.pendingItems.join('\n')).toContain('commercialAll=false');
    expect(disney2.catalogState).toBe('registered'); expect(disney2.totalResults).toBeNull(); expect(disney2.queryScopedCount).toBeUndefined();
    expect(disney2.sha256).toBe('fdd8fb5df2485613e0069123321a127d7a6f4ec395e4dad36fc8fc2d926e47ce');
    expect(disney2.entryKeys[0]).toBe('112'); expect(disney2.entryKeys).toHaveLength(3);
    expect(disney2.sendJudge).toBe('ready'); expect(disney2.baweiVerdict).toBe('pass'); expect(disney2.trueReadback).toBe('done');
    expect(disney2.pendingItems.join('\n')).toContain('commercialAll=false');
    expect(dockerhub2.catalogState).toBe('registered'); expect(dockerhub2.totalResults).toBeNull(); expect(dockerhub2.queryScopedCount).toBe(1147);
    expect(dockerhub2.sha256).toBe('94738c1f7633a2948547f832ef87e3267002ee4e57d7fa403218ae31e20b92b5');
    expect(dockerhub2.entryKeys[0]).toBe('climate/registry'); expect(dockerhub2.entryKeys).toHaveLength(3);
    expect(dockerhub2.sendJudge).toBe('ready'); expect(dockerhub2.baweiVerdict).toBe('pass'); expect(dockerhub2.trueReadback).toBe('done');
    expect(dockerhub2.pendingItems.join('\n')).toContain('commercialAll=false');
    expect(dogapi2.catalogState).toBe('registered'); expect(dogapi2.totalResults).toBe(283);
    expect(dogapi2.sha256).toBe('487bf181e6e2dab2e98a9bfa868d181dc5c559517b59d9613ff5fed0e955a2f1');
    expect(dogapi2.entryKeys[0]).toBe('036feed0-da8a-42c9-ab9a-57449b530b13'); expect(dogapi2.entryKeys).toHaveLength(3);
    expect(dogapi2.sendJudge).toBe('ready'); expect(dogapi2.baweiVerdict).toBe('pass'); expect(dogapi2.trueReadback).toBe('done');
    expect(dogapi2.pendingItems.join('\n')).toContain('commercialAll=false');
    expect(ebiols2.catalogState).toBe('registered'); expect(ebiols2.totalResults).toBe(296);
    expect(ebiols2.sha256).toBe('2a11a5f753badcc374cb4a716a9703c416fe6e1305e7e475b1bae81436b2e896');
    expect(ebiols2.entryKeys[0]).toBe('addicto'); expect(ebiols2.entryKeys).toHaveLength(3);
    expect(ebiols2.sendJudge).toBe('ready'); expect(ebiols2.baweiVerdict).toBe('pass'); expect(ebiols2.trueReadback).toBe('done');
    expect(ebiols2.pendingItems.join('\n')).toContain('commercialAll=false');
    expect(ecb2.catalogState).toBe('registered'); expect(ecb2.totalResults).toBeNull(); expect(ecb2.queryScopedCount).toBe(5);
    expect(ecb2.sha256).toBe('636479ad3334296d7654494609af25b0615d6c29bbf6fdacb3aac6d07d1950fa');
    expect(ecb2.entryKeys[0]).toBe('2025-08:2'); expect(ecb2.entryKeys).toHaveLength(3);
    expect(ecb2.sendJudge).toBe('ready'); expect(ecb2.baweiVerdict).toBe('pass'); expect(ecb2.trueReadback).toBe('done');
    expect(ecb2.pendingItems.join('\n')).toContain('commercialAll=false');
    expect(eccc2.catalogState).toBe('registered'); expect(eccc2.totalResults).toBe(8424);
    expect(eccc2.sha256).toBe('9f1472467eee4d03600ab28d149befaea2f8f68ce63177a65c3987603c8bae2b');
    expect(eccc2.entryKeys[0]).toBe('2'); expect(eccc2.entryKeys).toHaveLength(3);
    expect(eccc2.sendJudge).toBe('ready'); expect(eccc2.baweiVerdict).toBe('pass'); expect(eccc2.trueReadback).toBe('done');
    expect(eccc2.pendingItems.join('\n')).toContain('commercialAll=true');
    expect(ecfr2.catalogState).toBe('registered'); expect(ecfr2.totalResults).toBe(50);
    expect(ecfr2.sha256).toBe('104b213f310b2ce16e43b2f1508b0d1163a8ae8505887885020b88fa87ea2a1d');
    expect(ecfr2.entryKeys[0]).toBe('1'); expect(ecfr2.entryKeys).toHaveLength(3);
    expect(ecfr2.sendJudge).toBe('ready'); expect(ecfr2.baweiVerdict).toBe('pass'); expect(ecfr2.trueReadback).toBe('done');
    expect(ecfr2.pendingItems.join('\n')).toContain('commercialAll=false');
    expect(emojihub2.catalogState).toBe('registered'); expect(emojihub2.totalResults).toBeNull(); expect(emojihub2.queryScopedCount).toBeUndefined();
    expect(emojihub2.sha256).toBe('3ded084bf51ff55f563e69c7645e11a9cd8df7523d27a99ad490ea491b1a48fd');
    expect(emojihub2.entryKeys[0]).toBe('U+1F600'); expect(emojihub2.entryKeys).toHaveLength(3);
    expect(emojihub2.sendJudge).toBe('ready'); expect(emojihub2.baweiVerdict).toBe('pass'); expect(emojihub2.trueReadback).toBe('done');
    expect(emojihub2.pendingItems.join('\n')).toContain('commercialAll=false');
    expect(endoflife2.catalogState).toBe('registered'); expect(endoflife2.totalResults).toBeNull(); expect(endoflife2.queryScopedCount).toBeUndefined();
    expect(endoflife2.sha256).toBe('6054c9a7a96ef7a1950727b9a548f580c93f8d0ad62c1c1f802f7f7c13641969');
    expect(endoflife2.entryKeys[0]).toBe('3.15'); expect(endoflife2.entryKeys).toHaveLength(3);
    expect(endoflife2.sendJudge).toBe('ready'); expect(endoflife2.baweiVerdict).toBe('pass'); expect(endoflife2.trueReadback).toBe('done');
    expect(endoflife2.pendingItems.join('\n')).toContain('commercialAll=false');
    expect(ensembl2.catalogState).toBe('registered'); expect(ensembl2.totalResults).toBe(356);
    expect(ensembl2.sha256).toBe('db6da1ce667e8499e2d59f1a8fdbdf44d3f05a0c409305aebbd3d7f5827106e8');
    expect(ensembl2.entryKeys[0]).toBe('sinocyclocheilus_grahami'); expect(ensembl2.entryKeys).toHaveLength(3);
    expect(ensembl2.sendJudge).toBe('ready'); expect(ensembl2.baweiVerdict).toBe('pass'); expect(ensembl2.trueReadback).toBe('done');
    expect(ensembl2.pendingItems.join('\n')).toContain('commercialAll=true');
    expect(eol2.catalogState).toBe('registered'); expect(eol2.totalResults).toBeNull(); expect(eol2.queryScopedCount).toBe(155);
    expect(eol2.sha256).toBe('218436953c1432490d95b0e885a75afac52d9b23c47c13b2a4d9420324576c49');
    expect(eol2.entryKeys[0]).toBe('1270491:Panthera leo nubica'); expect(eol2.entryKeys).toHaveLength(3);
    expect(eol2.sendJudge).toBe('ready'); expect(eol2.baweiVerdict).toBe('pass'); expect(eol2.trueReadback).toBe('done');
    expect(eol2.pendingItems.join('\n')).toContain('commercialAll=false');
    expect(eonet2.catalogState).toBe('registered'); expect(eonet2.totalResults).toBeNull(); expect(eonet2.queryScopedCount).toBeUndefined();
    expect(eonet2.sha256).toBe('1983a07b62444ab892414e2459888e9327a960f6351a20b01a957f7c2bb31014');
    expect(eonet2.entryKeys[0]).toBe('EONET_27376:Tropical Cyclone 08P'); expect(eonet2.entryKeys).toHaveLength(3);
    expect(eonet2.sendJudge).toBe('ready'); expect(eonet2.baweiVerdict).toBe('pass'); expect(eonet2.trueReadback).toBe('done');
    expect(eonet2.pendingItems.join('\n')).toContain('commercialAll=false');
    expect(exchangerate2.catalogState).toBe('registered'); expect(exchangerate2.totalResults).toBeNull(); expect(exchangerate2.queryScopedCount).toBe(166);
    expect(exchangerate2.sha256).toBe('03e4cb336f23e9d437808ec9af46dddc5ca37f2f271c82761f8655fe4707c91d');
    expect(exchangerate2.entryKeys[0]).toBe('USD:1'); expect(exchangerate2.entryKeys).toHaveLength(3);
    expect(exchangerate2.sendJudge).toBe('ready'); expect(exchangerate2.baweiVerdict).toBe('pass'); expect(exchangerate2.trueReadback).toBe('done');
    expect(exchangerate2.pendingItems.join('\n')).toContain('commercialAll=false');
    expect(exoplanet2.catalogState).toBe('registered'); expect(exoplanet2.totalResults).toBeNull(); expect(exoplanet2.queryScopedCount).toBeUndefined();
    expect(exoplanet2.sha256).toBe('bbfdc3987f0bc6563fbb4ed5742d12ab2a620e78d7908722fe87897ba45e3c33');
    expect(exoplanet2.entryKeys[0]).toBe('Kepler-14 b:Kepler-14:2011'); expect(exoplanet2.entryKeys).toHaveLength(3);
    expect(exoplanet2.sendJudge).toBe('ready'); expect(exoplanet2.baweiVerdict).toBe('pass'); expect(exoplanet2.trueReadback).toBe('done');
    expect(exoplanet2.pendingItems.join('\n')).toContain('commercialAll=false');
    expect(fbi2.catalogState).toBe('registered'); expect(fbi2.totalResults).toBe(1293);
    expect(fbi2.sha256).toBe('aec5a59ab34cc358e498353a20aba98bb6d77832ff03554a356dca05e358c1f4');
    expect(fbi2.entryKeys[0]).toBe('712c3469993e4eb8ad706b65082b37ef'); expect(fbi2.entryKeys).toHaveLength(3);
    expect(fbi2.sendJudge).toBe('ready'); expect(fbi2.baweiVerdict).toBe('pass'); expect(fbi2.trueReadback).toBe('done');
    expect(fbi2.pendingItems.join('\n')).toContain('commercialAll=false');
    expect(fdic2.catalogState).toBe('registered'); expect(fdic2.totalResults).toBeNull(); expect(fdic2.queryScopedCount).toBe(4191);
    expect(fdic2.sha256).toBe('1a12e54bc76367d0ab968a48d781f943f433635422219bff7468a8b129d139ac');
    expect(fdic2.entryKeys[0]).toBe('14'); expect(fdic2.entryKeys).toHaveLength(3);
    expect(fdic2.sendJudge).toBe('ready'); expect(fdic2.baweiVerdict).toBe('pass'); expect(fdic2.trueReadback).toBe('done');
    expect(fdic2.pendingItems.join('\n')).toContain('commercialAll=false');
    expect(firstepss2.catalogState).toBe('registered'); expect(firstepss2.totalResults).toBe(434025);
    expect(firstepss2.sha256).toBe('c2379f4bcae15955f12fc521794d66d384ccdf9b2ee0aaa2cbc1821f21763546');
    expect(firstepss2.entryKeys[0]).toBe('CVE-2027-20601'); expect(firstepss2.entryKeys).toHaveLength(3);
    expect(firstepss2.sendJudge).toBe('ready'); expect(firstepss2.baweiVerdict).toBe('pass'); expect(firstepss2.trueReadback).toBe('done');
    expect(firstepss2.pendingItems.join('\n')).toContain('commercialAll=false');
    expect(flathub2.catalogState).toBe('registered'); expect(flathub2.totalResults).toBe(3439);
    expect(flathub2.sha256).toBe('cee6297f8bc4c8162941e15fb63756af27969ced29d95610860de5d90230d653');
    expect(flathub2.entryKeys[0]).toBe('org.mozilla.firefox'); expect(flathub2.entryKeys).toHaveLength(3);
    expect(flathub2.sendJudge).toBe('ready'); expect(flathub2.baweiVerdict).toBe('pass'); expect(flathub2.trueReadback).toBe('done');
    expect(flathub2.pendingItems.join('\n')).toContain('commercialAll=false');
    expect(frankfurter2.catalogState).toBe('registered'); expect(frankfurter2.totalResults).toBe(30);
    expect(frankfurter2.sha256).toBe('d943666faf93cd6a48c344437638ef7ce6bd8a4199b742b7743f72a146549e8a');
    expect(frankfurter2.entryKeys[0]).toBe('AUD'); expect(frankfurter2.entryKeys).toHaveLength(3);
    expect(frankfurter2.sendJudge).toBe('ready'); expect(frankfurter2.baweiVerdict).toBe('pass'); expect(frankfurter2.trueReadback).toBe('done');
    expect(frankfurter2.pendingItems.join('\n')).toContain('commercialAll=false');
    expect(fruityvice2.catalogState).toBe('registered'); expect(fruityvice2.totalResults).toBe(49);
    expect(fruityvice2.sha256).toBe('c7ed4ed68ab370bde1cd5f113737bc846cd09aab0b4ee27b2f5ef95b3f7fe7b8');
    expect(fruityvice2.entryKeys[0]).toBe('52:Persimmon'); expect(fruityvice2.entryKeys).toHaveLength(3);
    expect(fruityvice2.sendJudge).toBe('ready'); expect(fruityvice2.baweiVerdict).toBe('pass'); expect(fruityvice2.trueReadback).toBe('done');
    expect(fruityvice2.pendingItems.join('\n')).toContain('commercialAll=false');
    expect(genderize2.catalogState).toBe('registered'); expect(genderize2.totalResults).toBeNull(); expect(genderize2.queryScopedCount).toBeUndefined();
    expect(genderize2.sha256).toBe('3efcd02e7414c8a5035eca589febe40e0d9c26d7ae7e9e90125a2a62802b566b');
    expect(genderize2.entryKeys[0]).toBe('michael'); expect(genderize2.entryKeys).toHaveLength(3);
    expect(genderize2.sendJudge).toBe('ready'); expect(genderize2.baweiVerdict).toBe('pass'); expect(genderize2.trueReadback).toBe('done');
    expect(genderize2.pendingItems.join('\n')).toContain('commercialAll=false');
    expect(geonet2.catalogState).toBe('registered'); expect(geonet2.totalResults).toBeNull(); expect(geonet2.queryScopedCount).toBeUndefined();
    expect(geonet2.sha256).toBe('5832283689a006745cf194dc2bb8246c2c6d990cffe5e2a47107af6808b0b786');
    expect(geonet2.entryKeys[0]).toBe('2026p966368'); expect(geonet2.entryKeys).toHaveLength(3);
    expect(geonet2.sendJudge).toBe('ready'); expect(geonet2.baweiVerdict).toBe('pass'); expect(geonet2.trueReadback).toBe('done');
    expect(geonet2.pendingItems.join('\n')).toContain('commercialAll=true');
    expect(ghibli2.catalogState).toBe('registered'); expect(ghibli2.totalResults).toBeNull(); expect(ghibli2.queryScopedCount).toBeUndefined();
    expect(ghibli2.sha256).toBe('2e78b6977bb5dc9adf281363f7a2d3dd369f6a025000500ebeab4285d67086d8');
    expect(ghibli2.entryKeys[0]).toBe('2baf70d1-42bb-4437-b551-e5fed5a87abe:Castle in the Sky'); expect(ghibli2.entryKeys).toHaveLength(3);
    expect(ghibli2.sendJudge).toBe('ready'); expect(ghibli2.baweiVerdict).toBe('pass'); expect(ghibli2.trueReadback).toBe('done');
    expect(ghibli2.pendingItems.join('\n')).toContain('commercialAll=false');
    expect(gitlab2.catalogState).toBe('registered'); expect(gitlab2.totalResults).toBeNull(); expect(gitlab2.queryScopedCount).toBeUndefined();
    expect(gitlab2.sha256).toBe('5de9a0145715724649ec934eb3ab9021b98e19823f2e0721813f7196a0b2e93a');
    expect(gitlab2.entryKeys[0]).toBe('450:technomancy/leiningen'); expect(gitlab2.entryKeys).toHaveLength(3);
    expect(gitlab2.sendJudge).toBe('ready'); expect(gitlab2.baweiVerdict).toBe('pass'); expect(gitlab2.trueReadback).toBe('done');
    expect(gitlab2.pendingItems.join('\n')).toContain('commercialAll=false');
    expect(googledns2.catalogState).toBe('registered'); expect(googledns2.totalResults).toBeNull(); expect(googledns2.queryScopedCount).toBeUndefined();
    expect(googledns2.sha256).toBe('2f44bbff0dbe0387731aadbc9d4704a96f16e52ebd090de2986e5417bbbc872c');
    expect(googledns2.entryKeys[0]).toBe('142.251.116.102'); expect(googledns2.entryKeys).toHaveLength(3);
    expect(googledns2.sendJudge).toBe('ready'); expect(googledns2.baweiVerdict).toBe('pass'); expect(googledns2.trueReadback).toBe('done');
    expect(googledns2.pendingItems.join('\n')).toContain('commercialAll=false');
    expect(gutendex2.catalogState).toBe('registered'); expect(gutendex2.totalResults).toBeNull(); expect(gutendex2.queryScopedCount).toBe(24);
    expect(gutendex2.sha256).toBe('1fdef5addaa05a24d231b8f4b70ba37da6c6fbd5ca50f75bb65a6ea1e5540489');
    expect(gutendex2.entryKeys[0]).toBe('37968'); expect(gutendex2.entryKeys).toHaveLength(3);
    expect(gutendex2.sendJudge).toBe('ready'); expect(gutendex2.baweiVerdict).toBe('pass'); expect(gutendex2.trueReadback).toBe('done');
    expect(gutendex2.pendingItems.join('\n')).toContain('commercialAll=false');
    expect(gvp2.catalogState).toBe('registered'); expect(gvp2.totalResults).toBe(1206);
    expect(gvp2.sha256).toBe('911fb2b160a56c3da4f7d99875f8bb180227671ed8532659bc8b30097b0911fb');
    expect(gvp2.entryKeys[0]).toBe('355091:Sairecabur'); expect(gvp2.entryKeys).toHaveLength(3);
    expect(gvp2.sendJudge).toBe('ready'); expect(gvp2.baweiVerdict).toBe('pass'); expect(gvp2.trueReadback).toBe('done');
    expect(gvp2.pendingItems.join('\n')).toContain('commercialAll=false');
    expect(hal2.catalogState).toBe('registered'); expect(hal2.totalResults).toBeNull(); expect(hal2.queryScopedCount).toBe(82608);
    expect(hal2.sha256).toBe('1194a56c5b1c41660779ee07e13a502345b547f44015f0e1c138db1a6a1644f5');
    expect(hal2.entryKeys[0]).toBe('5228972'); expect(hal2.entryKeys).toHaveLength(3);
    expect(hal2.sendJudge).toBe('ready'); expect(hal2.baweiVerdict).toBe('pass'); expect(hal2.trueReadback).toBe('done');
    expect(hal2.pendingItems.join('\n')).toContain('commercialAll=false');
    expect(hex2.catalogState).toBe('registered'); expect(hex2.totalResults).toBeNull(); expect(hex2.queryScopedCount).toBeUndefined();
    expect(hex2.sha256).toBe('800efa05f5a5dcb7104ea0226b8ea5fa2f4817a01a8c461ad3af9f6c90066d16');
    expect(hex2.entryKeys[0]).toBe('a2ui:0.3.1'); expect(hex2.entryKeys).toHaveLength(3);
    expect(hex2.sendJudge).toBe('ready'); expect(hex2.baweiVerdict).toBe('pass'); expect(hex2.trueReadback).toBe('done');
    expect(hex2.pendingItems.join('\n')).toContain('commercialAll=false');
    expect(hgnc2.catalogState).toBe('registered'); expect(hgnc2.totalResults).toBeNull(); expect(hgnc2.queryScopedCount).toBe(5);
    expect(hgnc2.sha256).toBe('b2a30ccc5df7f6a60d4f9c062a138622d8c9aa2d24af271d3e3514f5dd0bd5db');
    expect(hgnc2.entryKeys[0]).toBe('BRCA1:HGNC:1100:1'); expect(hgnc2.entryKeys).toHaveLength(3);
    expect(hgnc2.sendJudge).toBe('ready'); expect(hgnc2.baweiVerdict).toBe('pass'); expect(hgnc2.trueReadback).toBe('done');
    expect(hgnc2.pendingItems.join('\n')).toContain('commercialAll=true');
    expect(hipolabs2.catalogState).toBe('registered'); expect(hipolabs2.totalResults).toBeNull(); expect(hipolabs2.queryScopedCount).toBe(321);
    expect(hipolabs2.sha256).toBe('4b30c747e3db332b4f18757aeee6d77b825dd0c55f1866811b4e1ddcaf0fb203');
    expect(hipolabs2.entryKeys[0]).toBe('IU Internationale Hochschule GmbH:iubh-fernstudium.de'); expect(hipolabs2.entryKeys).toHaveLength(3);
    expect(hipolabs2.sendJudge).toBe('ready'); expect(hipolabs2.baweiVerdict).toBe('pass'); expect(hipolabs2.trueReadback).toBe('done');
    expect(hipolabs2.pendingItems.join('\n')).toContain('commercialAll=false');
    expect(hko2.catalogState).toBe('registered'); expect(hko2.totalResults).toBeNull(); expect(hko2.queryScopedCount).toBeUndefined();
    expect(hko2.sha256).toBe('08617e4a43c9410e702ab9a9e512f9b3d2ffa37b818b2d49ab1c46e5d18e482f');
    expect(hko2.entryKeys[0]).toBe('Central & Western District:0mm'); expect(hko2.entryKeys).toHaveLength(3);
    expect(hko2.sendJudge).toBe('ready'); expect(hko2.baweiVerdict).toBe('pass'); expect(hko2.trueReadback).toBe('done');
    expect(hko2.pendingItems.join('\n')).toContain('commercialAll=false');
    expect(hn2.catalogState).toBe('registered'); expect(hn2.totalResults).toBeNull(); expect(hn2.queryScopedCount).toBe(132314);
    expect(hn2.sha256).toBe('d571471c3f3126b8e931c2a032262975993de6d7475098cfe04240fa31d932f2');
    expect(hn2.entryKeys[0]).toBe('28113852'); expect(hn2.entryKeys).toHaveLength(3);
    expect(hn2.sendJudge).toBe('ready'); expect(hn2.baweiVerdict).toBe('pass'); expect(hn2.trueReadback).toBe('done');
    expect(hn2.pendingItems.join('\n')).toContain('commercialAll=false');
    expect(huggingface2.catalogState).toBe('registered'); expect(huggingface2.totalResults).toBeNull(); expect(huggingface2.queryScopedCount).toBeUndefined();
    expect(huggingface2.sha256).toBe('333c55b155438aac74ec356a3f445f427b5a43961f77f1f314895e2e0a461021');
    expect(huggingface2.entryKeys[0]).toBe('climatebert/distilroberta-base-climate-f'); expect(huggingface2.entryKeys).toHaveLength(3);
    expect(huggingface2.sendJudge).toBe('ready'); expect(huggingface2.baweiVerdict).toBe('pass'); expect(huggingface2.trueReadback).toBe('done');
    expect(huggingface2.pendingItems.join('\n')).toContain('commercialAll=false');
    expect(ibge2.catalogState).toBe('registered'); expect(ibge2.totalResults).toBe(27);
    expect(ibge2.sha256).toBe('7ca1368dea3af83cba1af84ae8a7e88f1173c97586831d086cc8b3c1ba9c6596');
    expect(ibge2.entryKeys[0]).toBe('RO'); expect(ibge2.entryKeys).toHaveLength(3);
    expect(ibge2.sendJudge).toBe('ready'); expect(ibge2.baweiVerdict).toBe('pass'); expect(ibge2.trueReadback).toBe('done');
    expect(ibge2.pendingItems.join('\n')).toContain('commercialAll=false');
    expect(imf2.catalogState).toBe('registered'); expect(imf2.totalResults).toBeNull(); expect(imf2.queryScopedCount).toBeUndefined();
    expect(imf2.sha256).toBe('0237c9006063522f2828e7ea8675ba74aea83b18fe6e7e0347c500a0414ec0a5');
    expect(imf2.entryKeys[0]).toBe('NGDP_RPCH:WEO'); expect(imf2.entryKeys).toHaveLength(3);
    expect(imf2.sendJudge).toBe('ready'); expect(imf2.baweiVerdict).toBe('pass'); expect(imf2.trueReadback).toBe('done');
    expect(imf2.pendingItems.join('\n')).toContain('commercialAll=false');
    expect(inspire2.catalogState).toBe('registered'); expect(inspire2.totalResults).toBeNull(); expect(inspire2.queryScopedCount).toBe(118);
    expect(inspire2.sha256).toBe('49b6aedac98958cdc3cb8795e6bb137c5168d6436690f93da740f44ee8bbfdb5');
    expect(inspire2.entryKeys[0]).toBe('2752266'); expect(inspire2.entryKeys).toHaveLength(3);
    expect(inspire2.sendJudge).toBe('ready'); expect(inspire2.baweiVerdict).toBe('pass'); expect(inspire2.trueReadback).toBe('done');
    expect(inspire2.pendingItems.join('\n')).toContain('commercialAll=true');
    expect(itis2.catalogState).toBe('registered'); expect(itis2.totalResults).toBeNull(); expect(itis2.queryScopedCount).toBeUndefined();
    expect(itis2.sha256).toBe('e6635597621af23f7441c134755de77592b3f03e1dc5c0019629acad1dcfff47');
    expect(itis2.entryKeys[0]).toBe('trouts and salmons|161931'); expect(itis2.entryKeys).toHaveLength(3);
    expect(itis2.sendJudge).toBe('ready'); expect(itis2.baweiVerdict).toBe('pass'); expect(itis2.trueReadback).toBe('done');
    expect(itis2.pendingItems.join('\n')).toContain('commercialAll=true');
    expect(jma2.catalogState).toBe('registered'); expect(jma2.totalResults).toBeNull(); expect(jma2.queryScopedCount).toBeUndefined();
    expect(jma2.sha256).toBe('fe4a03bf05d9d803d2cec191631951353ba73d8d753ad70804eedc6ac97a022a');
    expect(jma2.entryKeys[0]).toBe('130010:313/111/101'); expect(jma2.entryKeys).toHaveLength(3);
    expect(jma2.sendJudge).toBe('ready'); expect(jma2.baweiVerdict).toBe('pass'); expect(jma2.trueReadback).toBe('done');
    expect(jma2.pendingItems.join('\n')).toContain('commercialAll=false');
    expect(jokeapi2.catalogState).toBe('registered'); expect(jokeapi2.totalResults).toBeNull(); expect(jokeapi2.queryScopedCount).toBeUndefined();
    expect(jokeapi2.sha256).toBe('07892c57aa02de20334c53c9402d7e389785f1a9aefdd0e37049be45f70b54fd');
    expect(jokeapi2.entryKeys[0]).toBe('73'); expect(jokeapi2.entryKeys).toHaveLength(3);
    expect(jokeapi2.sendJudge).toBe('ready'); expect(jokeapi2.baweiVerdict).toBe('pass'); expect(jokeapi2.trueReadback).toBe('done');
    expect(jokeapi2.pendingItems.join('\n')).toContain('commercialAll=false');
    expect(jolpica2.catalogState).toBe('registered'); expect(jolpica2.totalResults).toBe(37);
    expect(jolpica2.sha256).toBe('7c4da147bdd9586441191ae81c0caa8d0b9184c8f5d5ad8e46c3ec1ea01dbd59');
    expect(jolpica2.entryKeys[0]).toBe('albon'); expect(jolpica2.entryKeys).toHaveLength(3);
    expect(jolpica2.sendJudge).toBe('ready'); expect(jolpica2.baweiVerdict).toBe('pass'); expect(jolpica2.trueReadback).toBe('done');
    expect(jolpica2.pendingItems.join('\n')).toContain('commercialAll=false');
    expect(jplcad2.catalogState).toBe('registered'); expect(jplcad2.totalResults).toBeNull(); expect(jplcad2.queryScopedCount).toBe(31);
    expect(jplcad2.sha256).toBe('0b3e663984b4db78eb6f7a10aaa9ca0b963224950257fdc689e1bdaf4a04efb6');
    expect(jplcad2.entryKeys[0]).toBe('2026 XJ9'); expect(jplcad2.entryKeys).toHaveLength(3);
    expect(jplcad2.sendJudge).toBe('ready'); expect(jplcad2.baweiVerdict).toBe('pass'); expect(jplcad2.trueReadback).toBe('done');
    expect(jplcad2.pendingItems.join('\n')).toContain('commercialAll=false');
    expect(kegg2.catalogState).toBe('registered'); expect(kegg2.totalResults).toBeNull(); expect(kegg2.queryScopedCount).toBeUndefined();
    expect(kegg2.sha256).toBe('9f7233e5aeb75087a33a265905992ca580f83f263985e5d289559aa089851c3a');
    expect(kegg2.entryKeys[0]).toBe('hsa01100'); expect(kegg2.entryKeys).toHaveLength(3);
    expect(kegg2.sendJudge).toBe('ready'); expect(kegg2.baweiVerdict).toBe('pass'); expect(kegg2.trueReadback).toBe('done');
    expect(kegg2.pendingItems.join('\n')).toContain('commercialAll=false');
    expect(kraken2.catalogState).toBe('registered'); expect(kraken2.totalResults).toBeNull(); expect(kraken2.queryScopedCount).toBeUndefined();
    expect(kraken2.sha256).toBe('522778a417d9f1274c3f05c67b4baa651487b46916256fcfe1ec0a6fd09251a6');
    expect(kraken2.entryKeys[0]).toBe('SOLUSD:61.49'); expect(kraken2.entryKeys).toHaveLength(3);
    expect(kraken2.sendJudge).toBe('ready'); expect(kraken2.baweiVerdict).toBe('pass'); expect(kraken2.trueReadback).toBe('done');
    expect(kraken2.pendingItems.join('\n')).toContain('commercialAll=false');
    expect(languagetool2.catalogState).toBe('registered'); expect(languagetool2.totalResults).toBeNull(); expect(languagetool2.queryScopedCount).toBeUndefined();
    expect(languagetool2.sha256).toBe('6b7a393d286b8600e365eed28a9ed176502809ad839686851b179596ac3718ca');
    expect(languagetool2.entryKeys[0]).toBe('ar'); expect(languagetool2.entryKeys).toHaveLength(3);
    expect(languagetool2.sendJudge).toBe('ready'); expect(languagetool2.baweiVerdict).toBe('pass'); expect(languagetool2.trueReadback).toBe('done');
    expect(languagetool2.pendingItems.join('\n')).toContain('commercialAll=false');
    expect(launchlibrary2.catalogState).toBe('registered'); expect(launchlibrary2.totalResults).toBe(470);
    expect(launchlibrary2.sha256).toBe('b031ec42bd9ce21ca8c88656d75e7bb8d756617bdfc6ba13968c5b616c64e309');
    expect(launchlibrary2.entryKeys[0]).toBe('113d7d42-1e9d-4431-87a7-ccdf61580f4e:Long March 2C | Yaogan 51-01 to 03'); expect(launchlibrary2.entryKeys).toHaveLength(3);
    expect(launchlibrary2.sendJudge).toBe('ready'); expect(launchlibrary2.baweiVerdict).toBe('pass'); expect(launchlibrary2.trueReadback).toBe('done');
    expect(launchlibrary2.pendingItems.join('\n')).toContain('commercialAll=false');
    expect(lichess2.catalogState).toBe('registered'); expect(lichess2.totalResults).toBeNull(); expect(lichess2.queryScopedCount).toBeUndefined();
    expect(lichess2.sha256).toBe('4fced6234485d6ccb1289e82366bd81ce38a5680d70df5e0c9582a5cc4b5d8f0');
    expect(lichess2.entryKeys[0]).toBe('ediz_gurel:3364'); expect(lichess2.entryKeys).toHaveLength(3);
    expect(lichess2.sendJudge).toBe('ready'); expect(lichess2.baweiVerdict).toBe('pass'); expect(lichess2.trueReadback).toBe('done');
    expect(lichess2.pendingItems.join('\n')).toContain('commercialAll=false');
    expect(mangadex2.catalogState).toBe('registered'); expect(mangadex2.totalResults).toBe(96113);
    expect(mangadex2.sha256).toBe('26e5920d55069e64e0cc3d070340416bbf761e1f9d61328e24f4367b7ecd3f91');
    expect(mangadex2.entryKeys[0]).toBe('dc07afaa-643a-4bf4-a9d0-b21ecc101736'); expect(mangadex2.entryKeys).toHaveLength(3);
    expect(mangadex2.sendJudge).toBe('ready'); expect(mangadex2.baweiVerdict).toBe('pass'); expect(mangadex2.trueReadback).toBe('done');
    expect(mangadex2.pendingItems.join('\n')).toContain('commercialAll=false');
    expect(maven2.catalogState).toBe('registered'); expect(maven2.totalResults).toBeNull(); expect(maven2.queryScopedCount).toBe(126);
    expect(maven2.sha256).toBe('620216fe4c70023847fad115d18ed0ebab5f0644089e08a8d9abb117d2f314a8');
    expect(maven2.entryKeys[0]).toBe('org.ow2.frascati.examples:weather'); expect(maven2.entryKeys).toHaveLength(3);
    expect(maven2.sendJudge).toBe('ready'); expect(maven2.baweiVerdict).toBe('pass'); expect(maven2.trueReadback).toBe('done');
    expect(maven2.pendingItems.join('\n')).toContain('commercialAll=false');
    expect(mempool2.catalogState).toBe('registered'); expect(mempool2.totalResults).toBeNull(); expect(mempool2.queryScopedCount).toBeUndefined();
    expect(mempool2.sha256).toBe('f0f26843d0ce6c1f2bb490a6e7d7b65def6a627d8bd6737e5bc7139be2e52089');
    expect(mempool2.entryKeys[0]).toBe('foundryusa'); expect(mempool2.entryKeys).toHaveLength(3);
    expect(mempool2.sendJudge).toBe('ready'); expect(mempool2.baweiVerdict).toBe('pass'); expect(mempool2.trueReadback).toBe('done');
    expect(mempool2.pendingItems.join('\n')).toContain('commercialAll=false');
    expect(mesh2.catalogState).toBe('registered'); expect(mesh2.totalResults).toBeNull(); expect(mesh2.queryScopedCount).toBeUndefined();
    expect(mesh2.sha256).toBe('9b25417fc06caabbb2581eab927f70dc8b59e4a8f95c1215e536d25110a93e55');
    expect(mesh2.entryKeys[0]).toBe('http://id.nlm.nih.gov/mesh/D048909'); expect(mesh2.entryKeys).toHaveLength(3);
    expect(mesh2.sendJudge).toBe('ready'); expect(mesh2.baweiVerdict).toBe('pass'); expect(mesh2.trueReadback).toBe('done');
    expect(mesh2.pendingItems.join('\n')).toContain('commercialAll=false');
    expect(metdepartments2.catalogState).toBe('registered'); expect(metdepartments2.totalResults).toBe(19);
    expect(metdepartments2.sha256).toBe('b5a60d5715ae725acd47acf071db4e112535d6cf08663cc18088f916dcadf12b');
    expect(metdepartments2.entryKeys[0]).toBe('1:American Decorative Arts'); expect(metdepartments2.entryKeys).toHaveLength(3);
    expect(metdepartments2.sendJudge).toBe('ready'); expect(metdepartments2.baweiVerdict).toBe('pass'); expect(metdepartments2.trueReadback).toBe('done');
    expect(metdepartments2.pendingItems.join('\n')).toContain('commercialAll=true');
    expect(metacpan2.catalogState).toBe('registered'); expect(metacpan2.totalResults).toBeNull(); expect(metacpan2.queryScopedCount).toBe(293);
    expect(metacpan2.sha256).toBe('f288a8953c731cecb0ab5e62263111b5161e9a9af330c5e60ad8f4ca676a7945');
    expect(metacpan2.entryKeys[0]).toBe('Moose@0.45'); expect(metacpan2.entryKeys).toHaveLength(3);
    expect(metacpan2.sendJudge).toBe('ready'); expect(metacpan2.baweiVerdict).toBe('pass'); expect(metacpan2.trueReadback).toBe('done');
    expect(metacpan2.pendingItems.join('\n')).toContain('commercialAll=false');
    expect(metmuseum2.catalogState).toBe('registered'); expect(metmuseum2.totalResults).toBeNull(); expect(metmuseum2.queryScopedCount).toBe(179);
    expect(metmuseum2.sha256).toBe('73de3f25eed22e4fc027ad72f49c8f267725e0cbef212bc5b1223ff98c7118a7');
    expect(metmuseum2.entryKeys[0]).toBe('436524'); expect(metmuseum2.entryKeys).toHaveLength(3);
    expect(metmuseum2.sendJudge).toBe('ready'); expect(metmuseum2.baweiVerdict).toBe('pass'); expect(metmuseum2.trueReadback).toBe('done');
    expect(metmuseum2.pendingItems.join('\n')).toContain('commercialAll=true');
    expect(mozilla2.catalogState).toBe('registered'); expect(mozilla2.totalResults).toBeNull(); expect(mozilla2.queryScopedCount).toBe(357);
    expect(mozilla2.sha256).toBe('13b1f1b3e211188a705e6df7701faeaf7f52e23c88dbe3be8a2a6ea334617b5e');
    expect(mozilla2.entryKeys[0]).toBe('3167642'); expect(mozilla2.entryKeys).toHaveLength(3);
    expect(mozilla2.sendJudge).toBe('ready'); expect(mozilla2.baweiVerdict).toBe('pass'); expect(mozilla2.trueReadback).toBe('done');
    expect(mozilla2.pendingItems.join('\n')).toContain('commercialAll=false');
    expect(musicbrainz2.catalogState).toBe('registered'); expect(musicbrainz2.totalResults).toBeNull(); expect(musicbrainz2.queryScopedCount).toBe(137383);
    expect(musicbrainz2.sha256).toBe('805c7069b741e1f0c0079bfa4bc3712365c1a6d093f9e6b020dbac7092c08a95');
    expect(musicbrainz2.entryKeys[0]).toBe('b10bbbfc-cf9e-42e0-be17-e2c3e1d2600d:The Beatles'); expect(musicbrainz2.entryKeys).toHaveLength(3);
    expect(musicbrainz2.sendJudge).toBe('ready'); expect(musicbrainz2.baweiVerdict).toBe('pass'); expect(musicbrainz2.trueReadback).toBe('done');
    expect(musicbrainz2.pendingItems.join('\n')).toContain('commercialAll=false');
    expect(nager2.catalogState).toBe('registered'); expect(nager2.totalResults).toBeNull(); expect(nager2.queryScopedCount).toBe(19);
    expect(nager2.sha256).toBe('8738a17bd15d67d9afefde657b10059919aced6fb1133d39f5fed9991fe6a3bb');
    expect(nager2.entryKeys[0]).toBe('2026-01-01'); expect(nager2.entryKeys).toHaveLength(3);
    expect(nager2.sendJudge).toBe('ready'); expect(nager2.baweiVerdict).toBe('pass'); expect(nager2.trueReadback).toBe('done');
    expect(nager2.pendingItems.join('\n')).toContain('commercialAll=false');
    expect(nationalize2.catalogState).toBe('registered'); expect(nationalize2.totalResults).toBeNull(); expect(nationalize2.queryScopedCount).toBeUndefined();
    expect(nationalize2.sha256).toBe('5eb2e50fb1fda78cc49c5deb6b7ed76a8b44c8f9e79f587a309dad5625e7634c');
    expect(nationalize2.entryKeys[0]).toBe('US'); expect(nationalize2.entryKeys).toHaveLength(3);
    expect(nationalize2.sendJudge).toBe('ready'); expect(nationalize2.baweiVerdict).toBe('pass'); expect(nationalize2.trueReadback).toBe('done');
    expect(nationalize2.pendingItems.join('\n')).toContain('commercialAll=false');
    expect(nbp2.catalogState).toBe('registered'); expect(nbp2.totalResults).toBeNull(); expect(nbp2.queryScopedCount).toBeUndefined();
    expect(nbp2.sha256).toBe('b1b13c4c42e99dd4173ffeeae5fdb9c51b34b4a0893807e1c2b5c79caa462b15');
    expect(nbp2.entryKeys[0]).toBe('THB'); expect(nbp2.entryKeys).toHaveLength(3);
    expect(nbp2.sendJudge).toBe('ready'); expect(nbp2.baweiVerdict).toBe('pass'); expect(nbp2.trueReadback).toBe('done');
    expect(nbp2.pendingItems.join('\n')).toContain('commercialAll=true');
    expect(ncbi2.catalogState).toBe('registered'); expect(ncbi2.totalResults).toBeNull(); expect(ncbi2.queryScopedCount).toBeUndefined();
    expect(ncbi2.sha256).toBe('8158ac06c8ddc68d99e4466297673bc87b6bfe766325af147f098df9f06af146');
    expect(ncbi2.entryKeys[0]).toBe('pubmed'); expect(ncbi2.entryKeys).toHaveLength(3);
    expect(ncbi2.sendJudge).toBe('ready'); expect(ncbi2.baweiVerdict).toBe('pass'); expect(ncbi2.trueReadback).toBe('done');
    expect(ncbi2.pendingItems.join('\n')).toContain('commercialAll=false');
    expect(nhl2.catalogState).toBe('registered'); expect(nhl2.totalResults).toBeNull(); expect(nhl2.queryScopedCount).toBeUndefined();
    expect(nhl2.sha256).toBe('66ad0bfe5e1996480da592d0976ecf87e476bcd63c09baddf5b6e4785847f850');
    expect(nhl2.entryKeys[0]).toBe('EDM:58'); expect(nhl2.entryKeys).toHaveLength(3);
    expect(nhl2.sendJudge).toBe('ready'); expect(nhl2.baweiVerdict).toBe('pass'); expect(nhl2.trueReadback).toBe('done');
    expect(nhl2.pendingItems.join('\n')).toContain('commercialAll=false');
    expect(nobel2.catalogState).toBe('registered'); expect(nobel2.totalResults).toBe(688);
    expect(nobel2.sha256).toBe('8a1db65e19b596b505382118d12be557e2b37ad712d004d9e4e87ec2f456e693');
    expect(nobel2.entryKeys[0]).toBe('che-1901'); expect(nobel2.entryKeys).toHaveLength(3);
    expect(nobel2.sendJudge).toBe('ready'); expect(nobel2.baweiVerdict).toBe('pass'); expect(nobel2.trueReadback).toBe('done');
    expect(nobel2.pendingItems.join('\n')).toContain('commercialAll=true');
    expect(nodejs2.catalogState).toBe('registered'); expect(nodejs2.totalResults).toBeNull(); expect(nodejs2.queryScopedCount).toBeUndefined();
    expect(nodejs2.sha256).toBe('1cb388ed8747d68b094a291799f390ca6549e495c1e7b9c16f2e4466cae7eefc');
    expect(nodejs2.entryKeys[0]).toBe('v27.0.0-alpha.0.5.0:2026-12-23'); expect(nodejs2.entryKeys).toHaveLength(3);
    expect(nodejs2.sendJudge).toBe('ready'); expect(nodejs2.baweiVerdict).toBe('pass'); expect(nodejs2.trueReadback).toBe('done');
    expect(nodejs2.pendingItems.join('\n')).toContain('commercialAll=false');
    expect(nsf2.catalogState).toBe('registered'); expect(nsf2.totalResults).toBeNull(); expect(nsf2.queryScopedCount).toBe(10000);
    expect(nsf2.sha256).toBe('0a06a8f0b349368257bc135f28f09da30dec7c8d92c6302b95e553fdde58214f');
    expect(nsf2.entryKeys[0]).toBe('2636137@Louisiana State University'); expect(nsf2.entryKeys).toHaveLength(3);
    expect(nsf2.sendJudge).toBe('ready'); expect(nsf2.baweiVerdict).toBe('pass'); expect(nsf2.trueReadback).toBe('done');
    expect(nsf2.pendingItems.join('\n')).toContain('commercialAll=false');
    expect(nuget2.catalogState).toBe('registered'); expect(nuget2.totalResults).toBeNull(); expect(nuget2.queryScopedCount).toBe(28);
    expect(nuget2.sha256).toBe('48ff93bb1371cfa92b1a8fc8832d84299da6e7db56c46ac82e13d4285bed847e');
    expect(nuget2.entryKeys[0]).toBe('THoR.Nuke.Common.CI.GitLab.CodeClimate'); expect(nuget2.entryKeys).toHaveLength(3);
    expect(nuget2.sendJudge).toBe('ready'); expect(nuget2.baweiVerdict).toBe('pass'); expect(nuget2.trueReadback).toBe('done');
    expect(nuget2.pendingItems.join('\n')).toContain('commercialAll=false');
    expect(nyc3112.catalogState).toBe('registered'); expect(nyc3112.totalResults).toBeNull(); expect(nyc3112.queryScopedCount).toBeUndefined();
    expect(nyc3112.sha256).toBe('44e3bb34f0fc06185bfa3960221215ea2b5fec14e848b3a66a2e321eab7aa036');
    expect(nyc3112.entryKeys[0]).toBe('71566983'); expect(nyc3112.entryKeys).toHaveLength(3);
    expect(nyc3112.sendJudge).toBe('ready'); expect(nyc3112.baweiVerdict).toBe('pass'); expect(nyc3112.trueReadback).toBe('done');
    expect(nyc3112.pendingItems.join('\n')).toContain('commercialAll=false');
    expect(nyfed2.catalogState).toBe('registered'); expect(nyfed2.totalResults).toBe(6);
    expect(nyfed2.sha256).toBe('b541fffc5005a78849afbce76dd8230c504496dc61ab436cfe794d653f1f2e92');
    expect(nyfed2.entryKeys[0]).toBe('SOFRAI:2026-12-24'); expect(nyfed2.entryKeys).toHaveLength(3);
    expect(nyfed2.sendJudge).toBe('ready'); expect(nyfed2.baweiVerdict).toBe('pass'); expect(nyfed2.trueReadback).toBe('done');
    expect(nyfed2.pendingItems.join('\n')).toContain('commercialAll=false');
    expect(obis2.catalogState).toBe('registered'); expect(obis2.totalResults).toBeNull(); expect(obis2.queryScopedCount).toBe(3234173);
    expect(obis2.sha256).toBe('82476114125820aa43a06051a20da5217d7ed8b156d3cc4016470221f12d4eae');
    expect(obis2.entryKeys[0]).toBe('0000009c-677f-464b-88fd-1c30e6f46a75'); expect(obis2.entryKeys).toHaveLength(3);
    expect(obis2.sendJudge).toBe('ready'); expect(obis2.baweiVerdict).toBe('pass'); expect(obis2.trueReadback).toBe('done');
    expect(obis2.pendingItems.join('\n')).toContain('commercialAll=false');
    expect(ons2.catalogState).toBe('registered'); expect(ons2.totalResults).toBe(339);
    expect(ons2.sha256).toBe('c01e09c7b8738313a66164a904a70fef59ae642e4076c0f25d3cc60d7b7bb1a9');
    expect(ons2.entryKeys[0]).toBe('wellbeing-quarterly'); expect(ons2.entryKeys).toHaveLength(3);
    expect(ons2.sendJudge).toBe('ready'); expect(ons2.baweiVerdict).toBe('pass'); expect(ons2.trueReadback).toBe('done');
    expect(ons2.pendingItems.join('\n')).toContain('commercialAll=false');
    expect(openaire2.catalogState).toBe('registered'); expect(openaire2.totalResults).toBeNull(); expect(openaire2.queryScopedCount).toBe(634271);
    expect(openaire2.sha256).toBe('12cb607e9e61014da2e49f4c5cab1afeaaa2bc981f14afbc9c7f9c6b747c2100');
    expect(openaire2.entryKeys[0]).toBe('1287497f2a65::76d232ca863911bb7f7613a63975b721'); expect(openaire2.entryKeys).toHaveLength(3);
    expect(openaire2.sendJudge).toBe('ready'); expect(openaire2.baweiVerdict).toBe('pass'); expect(openaire2.trueReadback).toBe('done');
    expect(openaire2.pendingItems.join('\n')).toContain('commercialAll=false');
    expect(openalex2.catalogState).toBe('registered'); expect(openalex2.totalResults).toBe(301454250);
    expect(openalex2.sha256).toBe('8fc6562f4bde7bc06a718537276f6a5199a52bc62dfd91404f5584d119120c73');
    expect(openalex2.entryKeys[0]).toBe('https://openalex.org/W1775749144'); expect(openalex2.entryKeys).toHaveLength(3);
    expect(openalex2.sendJudge).toBe('ready'); expect(openalex2.baweiVerdict).toBe('pass'); expect(openalex2.trueReadback).toBe('done');
    expect(openalex2.pendingItems.join('\n')).toContain('commercialAll=true');
    expect(opendota2.catalogState).toBe('registered'); expect(opendota2.totalResults).toBe(128);
    expect(opendota2.sha256).toBe('c92105e6d1d4373392c7b43c1ef73063a9c8cd9dc2f55cc781ae6f9066dbee6f');
    expect(opendota2.entryKeys[0]).toBe(1); expect(opendota2.entryKeys).toHaveLength(3);
    expect(opendota2.sendJudge).toBe('ready'); expect(opendota2.baweiVerdict).toBe('pass'); expect(opendota2.trueReadback).toBe('done');
    expect(opendota2.pendingItems.join('\n')).toContain('commercialAll=false');
    expect(openligadb2.catalogState).toBe('registered'); expect(openligadb2.totalResults).toBe(853);
    expect(openligadb2.sha256).toBe('1321dc862bac4fad81c37cf323325f07895f0fda0e4eb1767ee43156428e5362');
    expect(openligadb2.entryKeys[0]).toBe(3); expect(openligadb2.entryKeys).toHaveLength(3);
    expect(openligadb2.sendJudge).toBe('ready'); expect(openligadb2.baweiVerdict).toBe('pass'); expect(openligadb2.trueReadback).toBe('done');
    expect(openligadb2.pendingItems.join('\n')).toContain('commercialAll=false');
    expect(openmeteo2.catalogState).toBe('registered'); expect(openmeteo2.totalResults).toBeNull(); expect(openmeteo2.queryScopedCount).toBeUndefined();
    expect(openmeteo2.sha256).toBe('0ca7289a197fff23bdc9966a1eab01ae8007b256f90a2b50b63e28ffbb120a56');
    expect(openmeteo2.entryKeys[0]).toBe(2950159); expect(openmeteo2.entryKeys).toHaveLength(3);
    expect(openmeteo2.sendJudge).toBe('ready'); expect(openmeteo2.baweiVerdict).toBe('pass'); expect(openmeteo2.trueReadback).toBe('done');
    expect(openmeteo2.pendingItems.join('\n')).toContain('commercialAll=false');
    expect(opensensemap2.catalogState).toBe('registered'); expect(opensensemap2.totalResults).toBeNull(); expect(opensensemap2.queryScopedCount).toBeUndefined();
    expect(opensensemap2.sha256).toBe('0584596fa03d256d8f9602570ec27891eb8590f4f45dbbf66d96e6c6aed2caee');
    expect(opensensemap2.entryKeys[0]).toBe('682b3a8f7f7c2000081caa66'); expect(opensensemap2.entryKeys).toHaveLength(3);
    expect(opensensemap2.sendJudge).toBe('ready'); expect(opensensemap2.baweiVerdict).toBe('pass'); expect(opensensemap2.trueReadback).toBe('done');
    expect(opensensemap2.pendingItems.join('\n')).toContain('commercialAll=false');
    expect(opensky2.catalogState).toBe('registered'); expect(opensky2.totalResults).toBeNull(); expect(opensky2.queryScopedCount).toBe(4);
    expect(opensky2.sha256).toBe('84576815914435da028d7174163833a17f7059ce957f4dabe8bec431311667bf');
    expect(opensky2.entryKeys[0]).toBe('4b1804:SWISS'); expect(opensky2.entryKeys).toHaveLength(3);
    expect(opensky2.sendJudge).toBe('ready'); expect(opensky2.baweiVerdict).toBe('pass'); expect(opensky2.trueReadback).toBe('done');
    expect(opensky2.pendingItems.join('\n')).toContain('commercialAll=false');
    expect(opentdb2.catalogState).toBe('registered'); expect(opentdb2.totalResults).toBe(21783);
    expect(opentdb2.sha256).toBe('a3123f2debf71e4cab0ac516d03f351d8e30e47f84fb551b4037ad71b9063a88');
    expect(opentdb2.entryKeys[0]).toBe('9:5484'); expect(opentdb2.entryKeys).toHaveLength(3);
    expect(opentdb2.sendJudge).toBe('ready'); expect(opentdb2.baweiVerdict).toBe('pass'); expect(opentdb2.trueReadback).toBe('done');
    expect(opentdb2.pendingItems.join('\n')).toContain('commercialAll=false');
    expect(opentopodata2.catalogState).toBe('registered'); expect(opentopodata2.totalResults).toBeNull(); expect(opentopodata2.queryScopedCount).toBe(3);
    expect(opentopodata2.sha256).toBe('2637b0eeac57944025e4cfd8544ee3410012afb392dc0f37d2efad6d48bc1f9f');
    expect(opentopodata2.entryKeys[0]).toBe('35.68|139.69'); expect(opentopodata2.entryKeys).toHaveLength(3);
    expect(opentopodata2.sendJudge).toBe('ready'); expect(opentopodata2.baweiVerdict).toBe('pass'); expect(opentopodata2.trueReadback).toBe('done');
    expect(opentopodata2.pendingItems.join('\n')).toContain('commercialAll=false');
    expect(optimade2.catalogState).toBe('registered'); expect(optimade2.totalResults).toBe(154387);
    expect(optimade2.sha256).toBe('b5b972e96513f9850b3b53a2d340602cd37dae86ea012e2342422dcc2eef1b39');
    expect(optimade2.entryKeys[0]).toBe('mp-35712'); expect(optimade2.entryKeys).toHaveLength(3);
    expect(optimade2.sendJudge).toBe('ready'); expect(optimade2.baweiVerdict).toBe('pass'); expect(optimade2.trueReadback).toBe('done');
    expect(optimade2.pendingItems.join('\n')).toContain('commercialAll=false');
    expect(osrm2.catalogState).toBe('registered'); expect(osrm2.totalResults).toBeNull(); expect(osrm2.queryScopedCount).toBeUndefined();
    expect(osrm2.sha256).toBe('08ff7f90589b32d3404676dd0a44f419a2d9293de1578d5ca9eeec81a0641ddf');
    expect(osrm2.entryKeys[0]).toBe('Friedrichstraße'); expect(osrm2.entryKeys).toHaveLength(3);
    expect(osrm2.sendJudge).toBe('ready'); expect(osrm2.baweiVerdict).toBe('pass'); expect(osrm2.trueReadback).toBe('done');
    expect(osrm2.pendingItems.join('\n')).toContain('commercialAll=false');
    expect(packagist2.catalogState).toBe('registered'); expect(packagist2.totalResults).toBeNull(); expect(packagist2.queryScopedCount).toBe(42);
    expect(packagist2.sha256).toBe('3f79baeae009a10dddfee2c3f22da089dba745440eef29d18bd545615a805205');
    expect(packagist2.entryKeys[0]).toBe('league/climate'); expect(packagist2.entryKeys).toHaveLength(3);
    expect(packagist2.sendJudge).toBe('ready'); expect(packagist2.baweiVerdict).toBe('pass'); expect(packagist2.trueReadback).toBe('done');
    expect(packagist2.pendingItems.join('\n')).toContain('commercialAll=false');
    expect(paleobiodb2.catalogState).toBe('registered'); expect(paleobiodb2.totalResults).toBeNull(); expect(paleobiodb2.queryScopedCount).toBe(710);
    expect(paleobiodb2.sha256).toBe('80a7824727501a4c1100deb4b137b61da273b2747eaaff870437ecc0957fa5f2');
    expect(paleobiodb2.entryKeys[0]).toBe('occ:185469'); expect(paleobiodb2.entryKeys).toHaveLength(3);
    expect(paleobiodb2.sendJudge).toBe('ready'); expect(paleobiodb2.baweiVerdict).toBe('pass'); expect(paleobiodb2.trueReadback).toBe('done');
    expect(paleobiodb2.pendingItems.join('\n')).toContain('commercialAll=false');
    expect(peeringdb2.catalogState).toBe('registered'); expect(peeringdb2.totalResults).toBeNull(); expect(peeringdb2.queryScopedCount).toBeUndefined();
    expect(peeringdb2.sha256).toBe('94f2efadf48054e570089ce795553305de1f6266b0363836e471cc073af9f1b4');
    expect(peeringdb2.entryKeys[0]).toBe('1:GTT Communications (AS4436)'); expect(peeringdb2.entryKeys).toHaveLength(3);
    expect(peeringdb2.sendJudge).toBe('ready'); expect(peeringdb2.baweiVerdict).toBe('pass'); expect(peeringdb2.trueReadback).toBe('done');
    expect(peeringdb2.pendingItems.join('\n')).toContain('commercialAll=false');
    expect(picsum2.catalogState).toBe('registered'); expect(picsum2.totalResults).toBeNull(); expect(picsum2.queryScopedCount).toBeUndefined();
    expect(picsum2.sha256).toBe('710b3299ba85d367f00a3b7e204d837248a3f8ce2052f812688388f077c5105e');
    expect(picsum2.entryKeys[0]).toBe('0'); expect(picsum2.entryKeys).toHaveLength(3);
    expect(picsum2.sendJudge).toBe('ready'); expect(picsum2.baweiVerdict).toBe('pass'); expect(picsum2.trueReadback).toBe('done');
    expect(picsum2.pendingItems.join('\n')).toContain('commercialAll=false');
    expect(plos2.catalogState).toBe('registered'); expect(plos2.totalResults).toBeNull(); expect(plos2.queryScopedCount).toBe(2672);
    expect(plos2.sha256).toBe('6a933f83e2a2b860dc442bdf997b198cb588346da3ff3d8f74787251672cf711');
    expect(plos2.entryKeys[0]).toBe('10.1371/journal.pclm.0000447'); expect(plos2.entryKeys).toHaveLength(3);
    expect(plos2.sendJudge).toBe('ready'); expect(plos2.baweiVerdict).toBe('pass'); expect(plos2.trueReadback).toBe('done');
    expect(plos2.pendingItems.join('\n')).toContain('commercialAll=false');
    expect(poetrydb2.catalogState).toBe('registered'); expect(poetrydb2.totalResults).toBe(129);
    expect(poetrydb2.sha256).toBe('f6492ea5cfd0ca3275432108de1b43f8130b09d2f73aa8419a42dfdadd6b1823');
    expect(poetrydb2.entryKeys[0]).toBe('Adam Lindsay Gordon'); expect(poetrydb2.entryKeys).toHaveLength(3);
    expect(poetrydb2.sendJudge).toBe('ready'); expect(poetrydb2.baweiVerdict).toBe('pass'); expect(poetrydb2.trueReadback).toBe('done');
    expect(poetrydb2.pendingItems.join('\n')).toContain('commercialAll=true');
    expect(pokeapi2.catalogState).toBe('registered'); expect(pokeapi2.totalResults).toBe(1351);
    expect(pokeapi2.sha256).toBe('6b7a321b7991c29d94c14c148b81e343fef1e805171520e3124b56a50093c5f4');
    expect(pokeapi2.entryKeys[0]).toBe(1); expect(pokeapi2.entryKeys).toHaveLength(3);
    expect(pokeapi2.sendJudge).toBe('ready'); expect(pokeapi2.baweiVerdict).toBe('pass'); expect(pokeapi2.trueReadback).toBe('done');
    expect(pokeapi2.pendingItems.join('\n')).toContain('commercialAll=false');
    expect(postcodes2.catalogState).toBe('registered'); expect(postcodes2.totalResults).toBeNull(); expect(postcodes2.queryScopedCount).toBeUndefined();
    expect(postcodes2.sha256).toBe('6cf22f684ea664d680b03071287e89c45e8b6184a3171f3b97b26cbf9f316587');
    expect(postcodes2.entryKeys[0]).toBe('SW1A 0AA:SW1A'); expect(postcodes2.entryKeys).toHaveLength(3);
    expect(postcodes2.sendJudge).toBe('ready'); expect(postcodes2.baweiVerdict).toBe('pass'); expect(postcodes2.trueReadback).toBe('done');
    expect(postcodes2.pendingItems.join('\n')).toContain('commercialAll=false');
    expect(pubmed2.catalogState).toBe('registered'); expect(pubmed2.totalResults).toBeNull(); expect(pubmed2.queryScopedCount).toBe(396325);
    expect(pubmed2.sha256).toBe('d0869e8aab50a1e5ef45665026f2eff9166b93e8809e3ceacd3386b41c64f3e4');
    expect(pubmed2.entryKeys[0]).toBe('43239900'); expect(pubmed2.entryKeys).toHaveLength(3);
    expect(pubmed2.sendJudge).toBe('ready'); expect(pubmed2.baweiVerdict).toBe('pass'); expect(pubmed2.trueReadback).toBe('done');
    expect(pubmed2.pendingItems.join('\n')).toContain('commercialAll=false');
    expect(pypi2.catalogState).toBe('registered'); expect(pypi2.totalResults).toBeNull(); expect(pypi2.queryScopedCount).toBeUndefined();
    expect(pypi2.sha256).toBe('bcfc6a202592e4e90f5a28ff002694eaa7c58ba741b76077f432b8bee1480111');
    expect(pypi2.entryKeys[0]).toBe('requests@2.34.2'); expect(pypi2.entryKeys).toHaveLength(1);
    expect(pypi2.sendJudge).toBe('ready'); expect(pypi2.baweiVerdict).toBe('pass'); expect(pypi2.trueReadback).toBe('done');
    expect(pypi2.pendingItems.join('\n')).toContain('commercialAll=false');
    expect(rcsb2.catalogState).toBe('registered'); expect(rcsb2.totalResults).toBeNull(); expect(rcsb2.queryScopedCount).toBe(97555);
    expect(rcsb2.sha256).toBe('2676938e934baf5099f289f23667f45ebac78ff14e3385e7d032ff2206ef5582');
    expect(rcsb2.entryKeys[0]).toBe('100D'); expect(rcsb2.entryKeys).toHaveLength(3);
    expect(rcsb2.sendJudge).toBe('ready'); expect(rcsb2.baweiVerdict).toBe('pass'); expect(rcsb2.trueReadback).toBe('done');
    expect(rcsb2.pendingItems.join('\n')).toContain('commercialAll=true');
    expect(reactome2.catalogState).toBe('registered'); expect(reactome2.totalResults).toBeNull(); expect(reactome2.queryScopedCount).toBe(905);
    expect(reactome2.sha256).toBe('32b34bdd05ddecac4c6fd4d19be8cba89d9cac0280011fc10df63ba803acbf71');
    expect(reactome2.entryKeys[0]).toBe('R-HSA-109581'); expect(reactome2.entryKeys).toHaveLength(3);
    expect(reactome2.sendJudge).toBe('ready'); expect(reactome2.baweiVerdict).toBe('pass'); expect(reactome2.trueReadback).toBe('done');
    expect(reactome2.pendingItems.join('\n')).toContain('commercialAll=true');
    expect(rickandmorty2.catalogState).toBe('registered'); expect(rickandmorty2.totalResults).toBe(826);
    expect(rickandmorty2.sha256).toBe('9960fd48783ea8bcc68d671ad330266abe7a42aaf21e4a7de697d9112ae68c65');
    expect(rickandmorty2.entryKeys[0]).toBe(1); expect(rickandmorty2.entryKeys).toHaveLength(3);
    expect(rickandmorty2.sendJudge).toBe('ready'); expect(rickandmorty2.baweiVerdict).toBe('pass'); expect(rickandmorty2.trueReadback).toBe('done');
    expect(rickandmorty2.pendingItems.join('\n')).toContain('commercialAll=false');
    expect(rubygems2.catalogState).toBe('registered'); expect(rubygems2.totalResults).toBeNull(); expect(rubygems2.queryScopedCount).toBeUndefined();
    expect(rubygems2.sha256).toBe('3e522fffb453516db2549ef1a08d197adcf701bf88d2f223584c94a4fdb1ead8');
    expect(rubygems2.entryKeys[0]).toBe('rails:8.1.4.1'); expect(rubygems2.entryKeys).toHaveLength(3);
    expect(rubygems2.sendJudge).toBe('ready'); expect(rubygems2.baweiVerdict).toBe('pass'); expect(rubygems2.trueReadback).toBe('done');
    expect(rubygems2.pendingItems.join('\n')).toContain('commercialAll=false');
    expect(sampleapis2.catalogState).toBe('registered'); expect(sampleapis2.totalResults).toBeNull(); expect(sampleapis2.queryScopedCount).toBeUndefined();
    expect(sampleapis2.sha256).toBe('dae930da356a942e3012b47ee0e243c6ff9e357bfcb7b18e57160f4e661d8b45');
    expect(sampleapis2.entryKeys[0]).toBe(1); expect(sampleapis2.entryKeys).toHaveLength(3);
    expect(sampleapis2.sendJudge).toBe('ready'); expect(sampleapis2.baweiVerdict).toBe('pass'); expect(sampleapis2.trueReadback).toBe('done');
    expect(sampleapis2.pendingItems.join('\n')).toContain('commercialAll=false');
    expect(scryfall2.catalogState).toBe('registered'); expect(scryfall2.totalResults).toBeNull(); expect(scryfall2.queryScopedCount).toBe(287);
    expect(scryfall2.sha256).toBe('e1146b5137eb69e74aaa568cb7e1b46c6f8267712695135e9ea388fae04ee212');
    expect(scryfall2.entryKeys[0]).toBe('aa8f58f1-4843-4926-b3c4-98898201c216'); expect(scryfall2.entryKeys).toHaveLength(3);
    expect(scryfall2.sendJudge).toBe('ready'); expect(scryfall2.baweiVerdict).toBe('pass'); expect(scryfall2.trueReadback).toBe('done');
    expect(scryfall2.pendingItems.join('\n')).toContain('commercialAll=false');
    expect(socrata2.catalogState).toBe('registered'); expect(socrata2.totalResults).toBeNull(); expect(socrata2.queryScopedCount).toBe(10000);
    expect(socrata2.sha256).toBe('fb56c208831a610e2f2f8a561e93ff3a9100877f0ff3d535658f63895db494f2');
    expect(socrata2.entryKeys[0]).toBe('9fxf-t2tr:www.dallasopendata.com'); expect(socrata2.entryKeys).toHaveLength(3);
    expect(socrata2.sendJudge).toBe('ready'); expect(socrata2.baweiVerdict).toBe('pass'); expect(socrata2.trueReadback).toBe('done');
    expect(socrata2.pendingItems.join('\n')).toContain('commercialAll=false');
    expect(spaceflight2.catalogState).toBe('registered'); expect(spaceflight2.totalResults).toBeNull(); expect(spaceflight2.queryScopedCount).toBe(279);
    expect(spaceflight2.sha256).toBe('0d026f07c71280a9ff1a77d122a2eb7912308862867d661c92736f0d8efdff92');
    expect(spaceflight2.entryKeys[0]).toBe(41518); expect(spaceflight2.entryKeys).toHaveLength(3);
    expect(spaceflight2.sendJudge).toBe('ready'); expect(spaceflight2.baweiVerdict).toBe('pass'); expect(spaceflight2.trueReadback).toBe('done');
    expect(spaceflight2.pendingItems.join('\n')).toContain('commercialAll=false');
    expect(ssb2.catalogState).toBe('registered'); expect(ssb2.totalResults).toBeNull(); expect(ssb2.queryScopedCount).toBeUndefined();
    expect(ssb2.sha256).toBe('78a27b67dea3cfcd2f3dd523d4fe57ac8b597eb67dbb5576ec741f70af857232');
    expect(ssb2.entryKeys[0]).toBe('al:Labour market and earnings'); expect(ssb2.entryKeys).toHaveLength(3);
    expect(ssb2.sendJudge).toBe('ready'); expect(ssb2.baweiVerdict).toBe('pass'); expect(ssb2.trueReadback).toBe('done');
    expect(ssb2.pendingItems.join('\n')).toContain('commercialAll=true');
    expect(sunrise2.catalogState).toBe('registered'); expect(sunrise2.totalResults).toBeNull(); expect(sunrise2.queryScopedCount).toBeUndefined();
    expect(sunrise2.sha256).toBe('d2ed67e95a9cf8dca6ca69aeeab2fc944a7dec43907c8ba7fe5469a5e5fe6156');
    expect(sunrise2.entryKeys[0]).toBe('sunrise:2026-12-25T08:05:15+00:00'); expect(sunrise2.entryKeys).toHaveLength(3);
    expect(sunrise2.sendJudge).toBe('ready'); expect(sunrise2.baweiVerdict).toBe('pass'); expect(sunrise2.trueReadback).toBe('done');
    expect(sunrise2.pendingItems.join('\n')).toContain('commercialAll=false');
    expect(swapi2.catalogState).toBe('registered'); expect(swapi2.totalResults).toBeNull(); expect(swapi2.queryScopedCount).toBe(15);
    expect(swapi2.sha256).toBe('00f1244f70f0e1bb704164694762e95ce99dbee6b0a9f84557416f973a2c2cae');
    expect(swapi2.entryKeys[0]).toBe('3'); expect(swapi2.entryKeys).toHaveLength(3);
    expect(swapi2.sendJudge).toBe('ready'); expect(swapi2.baweiVerdict).toBe('pass'); expect(swapi2.trueReadback).toBe('done');
    expect(swapi2.pendingItems.join('\n')).toContain('commercialAll=false');
    expect(swpc2.catalogState).toBe('registered'); expect(swpc2.totalResults).toBe(66);
    expect(swpc2.sha256).toBe('1ea34ae62b058ff56d803791188f239b1c9cb083d2cdbbb9904df1ca85ec9565');
    expect(swpc2.entryKeys[0]).toBe('K06A'); expect(swpc2.entryKeys).toHaveLength(3);
    expect(swpc2.sendJudge).toBe('ready'); expect(swpc2.baweiVerdict).toBe('pass'); expect(swpc2.trueReadback).toBe('done');
    expect(swpc2.pendingItems.join('\n')).toContain('commercialAll=true');
    expect(uncomtrade2.catalogState).toBe('registered'); expect(uncomtrade2.totalResults).toBeNull(); expect(uncomtrade2.queryScopedCount).toBe(3);
    expect(uncomtrade2.sha256).toBe('b6e241f6b8b2994793feca19c96f7b6689b37c0f311d367e83c2aaace6707bc2');
    expect(uncomtrade2.entryKeys[0]).toBe('156|2022|X|0|TOTAL'); expect(uncomtrade2.entryKeys).toHaveLength(3);
    expect(uncomtrade2.sendJudge).toBe('ready'); expect(uncomtrade2.baweiVerdict).toBe('pass'); expect(uncomtrade2.trueReadback).toBe('done');
    expect(uncomtrade2.pendingItems.join('\n')).toContain('commercialAll=false');
    expect(unsdg2.catalogState).toBe('registered'); expect(unsdg2.totalResults).toBe(17);
    expect(unsdg2.sha256).toBe('fbe6bb5f350fc67dfb1fdcfda15a318ffcabb93cbf5d4966420924cc5ed18ad6');
    expect(unsdg2.entryKeys[0]).toBe('1'); expect(unsdg2.entryKeys).toHaveLength(3);
    expect(unsdg2.sendJudge).toBe('ready'); expect(unsdg2.baweiVerdict).toBe('pass'); expect(unsdg2.trueReadback).toBe('done');
    expect(unsdg2.pendingItems.join('\n')).toContain('commercialAll=false');
    expect(unhcr2.catalogState).toBe('registered'); expect(unhcr2.totalResults).toBeNull(); expect(unhcr2.queryScopedCount).toBeUndefined();
    expect(unhcr2.sha256).toBe('bd3f4707aaca254ba5d94f0e7d54281a1405512871d47d9a365576a6eba645f6');
    expect(unhcr2.entryKeys[0]).toBe('AFG:2023'); expect(unhcr2.entryKeys).toHaveLength(3);
    expect(unhcr2.sendJudge).toBe('ready'); expect(unhcr2.baweiVerdict).toBe('pass'); expect(unhcr2.trueReadback).toBe('done');
    expect(unhcr2.pendingItems.join('\n')).toContain('commercialAll=true');
    expect(usgswater2.catalogState).toBe('registered'); expect(usgswater2.totalResults).toBeNull(); expect(usgswater2.queryScopedCount).toBeUndefined();
    expect(usgswater2.sha256).toBe('3dfff5d0b4458baf5f36c15ef67d6ef3bddd5e285ea3c403a61aeb45c372a3cc');
    expect(usgswater2.entryKeys[0]).toBe('01645000:SENECA CREEK AT DAWSONVILLE, MD:517'); expect(usgswater2.entryKeys).toHaveLength(3);
    expect(usgswater2.sendJudge).toBe('ready'); expect(usgswater2.baweiVerdict).toBe('pass'); expect(usgswater2.trueReadback).toBe('done');
    expect(usgswater2.pendingItems.join('\n')).toContain('commercialAll=false');
    expect(vam2.catalogState).toBe('registered'); expect(vam2.totalResults).toBeNull(); expect(vam2.queryScopedCount).toBe(476);
    expect(vam2.sha256).toBe('078c5a73344cfce6fcbc687cc225b56ac20e68a27f209b4d805a232cc4704f3e');
    expect(vam2.entryKeys[0]).toBe('O224981'); expect(vam2.entryKeys).toHaveLength(3);
    expect(vam2.sendJudge).toBe('ready'); expect(vam2.baweiVerdict).toBe('pass'); expect(vam2.trueReadback).toBe('done');
    expect(vam2.pendingItems.join('\n')).toContain('commercialAll=false');
    expect(wikipedia2.catalogState).toBe('registered'); expect(wikipedia2.totalResults).toBeNull(); expect(wikipedia2.queryScopedCount).toBe(176726);
    expect(wikipedia2.sha256).toBe('64a70712c82d6fc299a654ae2755b3c358ca5075c8eaf3b498b54463a1bd91d2');
    expect(wikipedia2.entryKeys[0]).toBe(5999); expect(wikipedia2.entryKeys).toHaveLength(3);
    expect(wikipedia2.sendJudge).toBe('ready'); expect(wikipedia2.baweiVerdict).toBe('pass'); expect(wikipedia2.trueReadback).toBe('done');
    expect(wikipedia2.pendingItems.join('\n')).toContain('commercialAll=false');
    expect(wordpress2.catalogState).toBe('registered'); expect(wordpress2.totalResults).toBeNull(); expect(wordpress2.queryScopedCount).toBe(80132);
    expect(wordpress2.sha256).toBe('55e48f5b7d2a09f647071de21cd3bc60275894f3283e203313bb546fa2040bd7');
    expect(wordpress2.entryKeys[0]).toBe('elementor@4.4.4'); expect(wordpress2.entryKeys).toHaveLength(3);
    expect(wordpress2.sendJudge).toBe('ready'); expect(wordpress2.baweiVerdict).toBe('pass'); expect(wordpress2.trueReadback).toBe('done');
    expect(wordpress2.pendingItems.join('\n')).toContain('commercialAll=false');
    expect(worms2.catalogState).toBe('registered'); expect(worms2.totalResults).toBeNull(); expect(worms2.queryScopedCount).toBeUndefined();
    expect(worms2.sha256).toBe('fcdc5319529c79d35e52da0257ef3b4f3ad4ce32cbcf5bd10aee51156bdbe230');
    expect(worms2.entryKeys[0]).toBe('125732'); expect(worms2.entryKeys).toHaveLength(3);
    expect(worms2.sendJudge).toBe('ready'); expect(worms2.baweiVerdict).toBe('pass'); expect(worms2.trueReadback).toBe('done');
    expect(worms2.pendingItems.join('\n')).toContain('commercialAll=false');
    expect(ygoprodeck2.catalogState).toBe('registered'); expect(ygoprodeck2.totalResults).toBe(14752);
    expect(ygoprodeck2.sha256).toBe('96dcd0c144515554c93e97fdedb65a14b963a271b9b486bde6ec264948843e57');
    expect(ygoprodeck2.entryKeys[0]).toBe(149694341); expect(ygoprodeck2.entryKeys).toHaveLength(3);
    expect(ygoprodeck2.sendJudge).toBe('ready'); expect(ygoprodeck2.baweiVerdict).toBe('pass'); expect(ygoprodeck2.trueReadback).toBe('done');
    expect(ygoprodeck2.pendingItems.join('\n')).toContain('commercialAll=false');
    expect(zenodo2.catalogState).toBe('registered'); expect(zenodo2.totalResults).toBeNull(); expect(zenodo2.queryScopedCount).toBe(126095);
    expect(zenodo2.sha256).toBe('a9a6e88ee698aa1fd51cd6bba9b618b3f55b0b09ff4ef23d403a40b465e2f9c4');
    expect(zenodo2.entryKeys[0]).toBe(25215580); expect(zenodo2.entryKeys).toHaveLength(3);
    expect(zenodo2.sendJudge).toBe('ready'); expect(zenodo2.baweiVerdict).toBe('pass'); expect(zenodo2.trueReadback).toBe('done');
    expect(zenodo2.pendingItems.join('\n')).toContain('commercialAll=false');
    expect(zippopotam2.catalogState).toBe('registered'); expect(zippopotam2.totalResults).toBeNull(); expect(zippopotam2.queryScopedCount).toBe(104);
    expect(zippopotam2.sha256).toBe('5a91a60b00ad35570caff79c604cbb50f9ab2cb5fcfe1147572d692040438214');
    expect(zippopotam2.entryKeys[0]).toBe('90001:Los Angeles'); expect(zippopotam2.entryKeys).toHaveLength(3);
    expect(zippopotam2.sendJudge).toBe('ready'); expect(zippopotam2.baweiVerdict).toBe('pass'); expect(zippopotam2.trueReadback).toBe('done');
    expect(zippopotam2.pendingItems.join('\n')).toContain('commercialAll=false');
    expect(thecocktaildb2.catalogState).toBe('registered'); expect(thecocktaildb2.totalResults).toBeNull(); expect(thecocktaildb2.queryScopedCount).toBe(6);
    expect(thecocktaildb2.sha256).toBe('9b9a2356fd1fafa7b297fb7a69928891350712fba1fe2b3b1b42ea06c0f0618d');
    expect(thecocktaildb2.entryKeys[0]).toBe('11007'); expect(thecocktaildb2.entryKeys).toHaveLength(3);
    expect(thecocktaildb2.sendJudge).toBe('ready'); expect(thecocktaildb2.baweiVerdict).toBe('pass'); expect(thecocktaildb2.trueReadback).toBe('done');
    expect(thecocktaildb2.pendingItems.join('\n')).toContain('commercialAll=false');
    expect(themealdb2.catalogState).toBe('registered'); expect(themealdb2.totalResults).toBeNull(); expect(themealdb2.queryScopedCount).toBe(25);
    expect(themealdb2.sha256).toBe('3170eb11dd4870fbd71d44c7582490f5d7f83e6be7359f36de921aaeab4a70bb');
    expect(themealdb2.entryKeys[0]).toBe('52795'); expect(themealdb2.entryKeys).toHaveLength(3);
    expect(themealdb2.sendJudge).toBe('ready'); expect(themealdb2.baweiVerdict).toBe('pass'); expect(themealdb2.trueReadback).toBe('done');
    expect(themealdb2.pendingItems.join('\n')).toContain('commercialAll=false');
    expect(tvmaze2.catalogState).toBe('registered'); expect(tvmaze2.totalResults).toBeNull(); expect(tvmaze2.queryScopedCount).toBe(10);
    expect(tvmaze2.sha256).toBe('728f2ea243f9b44c0ce19c77af01796c14322626acff7ee8badbae1dc3041c08');
    expect(tvmaze2.entryKeys[0]).toBe('35459'); expect(tvmaze2.entryKeys).toHaveLength(3);
    expect(tvmaze2.sendJudge).toBe('ready'); expect(tvmaze2.baweiVerdict).toBe('pass'); expect(tvmaze2.trueReadback).toBe('done');
    expect(tvmaze2.pendingItems.join('\n')).toContain('commercialAll=false');
    expect(ucsc2.catalogState).toBe('registered'); expect(ucsc2.totalResults).toBe(239);
    expect(ucsc2.sha256).toBe('af89af722fbdf468d70f86940c464fe8ebe89a43aea75a53a465e1a595322cb1');
    expect(ucsc2.entryKeys[0]).toBe('ailMel1:Panda'); expect(ucsc2.entryKeys).toHaveLength(3);
    expect(ucsc2.sendJudge).toBe('ready'); expect(ucsc2.baweiVerdict).toBe('pass'); expect(ucsc2.trueReadback).toBe('done');
    expect(ucsc2.pendingItems.join('\n')).toContain('commercialAll=false');
    for (const d of o.doors) {
      expect(d.delivered).toBe(false); expect(d.chainClosed).toBe(false);
      expect(d.pendingItems.join('\n')).toContain('未销账');
    }
    expect(o.totals).toEqual({
      doors: 208, reconInProgress: 0, baweiPass: 205, catalogRegistered: 208, draft: 0, sendJudgeReady: 208, trueReadbackDone: 208,
      delivered: 0, chainClosed: 0, sampleEntries: 622,
      totalResultsSum: 221740 + 1807713 + 110288 + 296 + 19154 + 617293 + 18237 + 10868 + 423264 + 2921148 + 3540294 + 133668 + 65722 + 98 + 82446 + 1867 + 753 + 239 + 159025 + 78317 + 283 + 296 + 8424 + 50 + 356 + 1293 + 434025 + 3439 + 30 + 49 + 1206 + 27 + 37 + 470 + 96113 + 19 + 688 + 6 + 339 + 301454250 + 128 + 853 + 21783 + 154387 + 129 + 1351 + 826 + 66 + 17 + 14752 + 239,
    });
    expect(o.accepted).toBe(false); expect(o.price).toBeNull();
  });
  it('EuropePMC造假(草案状态/假送判/sha对不上/真读计数造假/假验收)→抛,不冒充闭环', () => {
    const fakeCatalog = (patch: Record<string, unknown>) => () =>
      buildDoorsOverview({ ...ALL, europepmc: { catalog: { ...europepmc.catalog, ...patch }, readback: europepmc.readback }  });
    expect(fakeCatalog({ status: 'draft-not-sent' })).toThrow();
    expect(fakeCatalog({ sendJudge: 'ready' })).toThrow();
    expect(fakeCatalog({ sampleCount: 99 })).toThrow();
    expect(fakeCatalog({ sha256: 'x'.repeat(64) })).toThrow();
    expect(fakeCatalog({ accepted: true })).toThrow();
    const fakeReadback = (patch: Record<string, unknown>) => () =>
      buildDoorsOverview({ ...ALL, europepmc: { catalog: europepmc.catalog, readback: { ...europepmc.readback, ...patch } }  });
    expect(fakeReadback({ catalogSha256: '0'.repeat(64) })).toThrow(/sha mismatch/);
    expect(fakeReadback({ checkedCount: 99 })).toThrow();
    expect(fakeReadback({ titleMatchCount: 99 })).toThrow(/readback invalid/);
    expect(fakeReadback({ sendJudge: 'ready' })).toThrow(/readback invalid/);
  });
  it('arXiv/Crossref证据造假→总览抛错不拼假闭环', () => {
    expect(() => buildDoorsOverview({ ...ALL,
      arxiv: { ...arxiv, authors: { ...arxiv.authors, sampleSha256: '0'.repeat(64) } },
    })).toThrow(/sha mismatch/);
    expect(() => buildDoorsOverview({ ...ALL, crossref: { ...crossref, catalog: { ...crossref.catalog, sampleCount: 99 } }, europepmc, worldbank, usgs, secEdgar, treasury, gbif, pubchem,
     })).toThrow();
    expect(() => buildDoorsOverview({ ...ALL, crossref: { ...crossref, readback: { ...crossref.readback, catalogSha256: '0'.repeat(64) } },
      europepmc, worldbank, usgs, secEdgar, treasury, gbif, pubchem,
     })).toThrow(/sha mismatch/);
    expect(() => buildDoorsOverview({ ...ALL, worldbank: { ...worldbank, catalog: { ...worldbank.catalog, sampleCount: 99 } },
     })).toThrow();
    expect(() => buildDoorsOverview({ ...ALL, worldbank: { ...worldbank, catalog: { ...worldbank.catalog, accepted: true } },
     })).toThrow();
    expect(() => buildDoorsOverview({ ...ALL, worldbank: { ...worldbank, readback: { ...worldbank.readback, catalogSha256: '0'.repeat(64) } },
     })).toThrow(/sha mismatch/);
    // USGS造假:假送判/计数造假/假验收→抛
    expect(() => buildDoorsOverview({ ...ALL, usgs: { catalog: { ...usgs.catalog, sendJudge: 'ready' }, readback: usgs.readback },
     })).toThrow();
    expect(() => buildDoorsOverview({ ...ALL, usgs: { catalog: { ...usgs.catalog, sampleCount: 99 }, readback: usgs.readback },
     })).toThrow();
    expect(() => buildDoorsOverview({ ...ALL, usgs: { catalog: { ...usgs.catalog, accepted: true }, readback: usgs.readback },
     })).toThrow();
    expect(() => buildDoorsOverview({ ...ALL, usgs: { catalog: usgs.catalog, readback: { ...usgs.readback, catalogSha256: '0'.repeat(64) } },
     })).toThrow(/sha mismatch/);
    // SEC登记造假:假送判/假验收/计数造假/sha造假→抛
    for (const patch of [{ sendJudge: 'ready' }, { accepted: true },
      { sampleCount: 99 }, { sha256: 'x'.repeat(64) }, { endpoint: 'https://example.com/x.json' }]) {
      expect(() => buildDoorsOverview({ ...ALL, secEdgar: { catalog: { ...secEdgar.catalog, ...patch } },
       })).toThrow();
    }
    // Treasury登记造假:草案冒充/假送判/假验收/计数造假→抛
    for (const patch of [{ status: 'draft-not-sent' }, { sendJudge: 'ready' }, { accepted: true },
      { sampleCount: 99 }, { sha256: 'x'.repeat(64) }, { totalResults: 1 }]) {
      expect(() => buildDoorsOverview({ ...ALL, treasury: { catalog: { ...treasury.catalog, ...patch } },
       })).toThrow();
    }
    // SEC真读造假:sha对不上→抛,不冒充真读done
    expect(() => buildDoorsOverview({ ...ALL, secEdgar: { ...secEdgar, readback: { ...secEdgar.readback, catalogSha256: '0'.repeat(64) } },
     })).toThrow(/sha mismatch/);
    // GBIF登记造假:草案冒充/假送判/假验收/计数造假/口径造假→抛
    for (const patch of [{ status: 'draft-not-sent' }, { sendJudge: 'ready' }, { accepted: true },
      { sampleCount: 99 }, { sha256: 'x'.repeat(64) }, { totalResults: 1 },
      { totalResultsScope: 'all GBIF occurrences' }, { endpoint: 'https://example.com/x' }]) {
      expect(() => buildDoorsOverview({ ...ALL, gbif: { ...gbif, catalog: { ...gbif.catalog, ...patch } },
       })).toThrow();
    }
    // PubChem登记造假:草案冒充/假送判/假验收/计数造假/总数造假/endpoint造假→抛
    for (const patch of [{ status: 'draft-not-sent' }, { sendJudge: 'ready' }, { accepted: true },
      { sampleCount: 99 }, { sha256: 'x'.repeat(64) }, { totalResults: 1 },
      { endpoint: 'https://example.com/x' }]) {
      expect(() => buildDoorsOverview({ ...ALL, pubchem: { ...pubchem, catalog: { ...pubchem.catalog, ...patch } },
       })).toThrow();
    }
    // FEMA/Eurostat/ClinicalTrials/openFDA/FederalRegister/LOC登记造假:草案冒充/假送判/假验收/计数造假→抛
    for (const patch of [{ status: 'draft-not-sent' }, { sendJudge: 'ready' }, { accepted: true }, { sampleCount: 99 }]) {
      expect(() => buildDoorsOverview({ ...ALL, fema: { ...fema, catalog: { ...fema.catalog, ...patch } } })).toThrow();
      expect(() => buildDoorsOverview({ ...ALL, eurostat: { ...eurostat, catalog: { ...eurostat.catalog, ...patch } } })).toThrow();
      expect(() => buildDoorsOverview({ ...ALL, clinicaltrials: { ...clinicaltrials, catalog: { ...clinicaltrials.catalog, ...patch } } })).toThrow();
      expect(() => buildDoorsOverview({ ...ALL, openfda: { ...openfda, catalog: { ...openfda.catalog, ...patch } } })).toThrow();
      expect(() => buildDoorsOverview({ ...ALL, federalregister: { ...federalregister, catalog: { ...federalregister.catalog, ...patch } } })).toThrow();
      expect(() => buildDoorsOverview({ ...ALL, loc: { ...loc, catalog: { ...loc.catalog, ...patch } } })).toThrow();
    }
    // NWS/BLS/NASA/NOAA/CDC登记造假:草案冒充/假送判/假验收/计数造假→抛
    for (const patch of [{ status: 'draft-not-sent' }, { sendJudge: 'ready' }, { accepted: true }, { sampleCount: 99 }, { totalResults: 1 }]) {
      expect(() => buildDoorsOverview({ ...ALL, nws: { ...nws, catalog: { ...nws.catalog, ...patch } } })).toThrow();
      expect(() => buildDoorsOverview({ ...ALL, bls: { ...bls, catalog: { ...bls.catalog, ...patch } } })).toThrow();
      expect(() => buildDoorsOverview({ ...ALL, nasa: { ...nasa, catalog: { ...nasa.catalog, ...patch } } })).toThrow();
      expect(() => buildDoorsOverview({ ...ALL, noaa: { ...noaa, catalog: { ...noaa.catalog, ...patch } } })).toThrow();
      expect(() => buildDoorsOverview({ ...ALL, cdc: { ...cdc, catalog: { ...cdc.catalog, ...patch } } })).toThrow();
    }
    // USAspending/EPA/WHO/碳强度登记造假:草案冒充/假送判/假验收/计数造假/总数造假→抛,不垫数
    for (const patch of [{ status: 'draft-not-sent' }, { sendJudge: 'ready' }, { accepted: true }, { sampleCount: 99 }, { totalResults: 1 }]) {
      expect(() => buildDoorsOverview({ ...ALL, usaspending: { ...usaspending, catalog: { ...usaspending.catalog, ...patch } } })).toThrow();
      expect(() => buildDoorsOverview({ ...ALL, epa: { ...epa, catalog: { ...epa.catalog, ...patch } } })).toThrow();
      expect(() => buildDoorsOverview({ ...ALL, who: { ...who, catalog: { ...who.catalog, ...patch } } })).toThrow();
      expect(() => buildDoorsOverview({ ...ALL, carbon: { ...carbon, catalog: { ...carbon.catalog, ...patch } } })).toThrow();
    }
    // UniProt/NHTSA/食品/克利夫兰登记造假:草案冒充/假送判/假验收/计数造假/总数造假→抛,不垫数
    for (const patch of [{ status: 'draft-not-sent' }, { sendJudge: 'ready' }, { accepted: true }, { sampleCount: 99 }, { totalResults: 1 }]) {
      expect(() => buildDoorsOverview({ ...ALL, uniprot: { ...uniprot, catalog: { ...uniprot.catalog, ...patch } } })).toThrow();
      expect(() => buildDoorsOverview({ ...ALL, nhtsa: { ...nhtsa, catalog: { ...nhtsa.catalog, ...patch } } })).toThrow();
      expect(() => buildDoorsOverview({ ...ALL, openfoodfacts: { ...openfoodfacts, catalog: { ...openfoodfacts.catalog, ...patch } } })).toThrow();
      expect(() => buildDoorsOverview({ ...ALL, cleveland: { ...cleveland, catalog: { ...cleveland.catalog, ...patch } } })).toThrow();
    }
    // 四门真读造假:sha对不上→抛,不冒充真读done/八维pass
    expect(() => buildDoorsOverview({ ...ALL, usaspending: { ...usaspending, readback: { ...usaspending.readback, catalogSha256: '0'.repeat(64) } } })).toThrow(/sha mismatch/);
    expect(() => buildDoorsOverview({ ...ALL, epa: { ...epa, readback: { ...epa.readback, catalogSha256: '0'.repeat(64) } } })).toThrow(/sha mismatch/);
    expect(() => buildDoorsOverview({ ...ALL, who: { ...who, readback: { ...who.readback, catalogSha256: '0'.repeat(64) } } })).toThrow(/sha mismatch/);
    expect(() => buildDoorsOverview({ ...ALL, carbon: { ...carbon, readback: { ...carbon.readback, catalogSha256: '0'.repeat(64) } } })).toThrow(/sha mismatch/);
    expect(() => buildDoorsOverview({ ...ALL, uniprot: { ...uniprot, readback: { ...uniprot.readback, catalogSha256: '0'.repeat(64) } } })).toThrow(/sha mismatch/);
    expect(() => buildDoorsOverview({ ...ALL, nhtsa: { ...nhtsa, readback: { ...nhtsa.readback, catalogSha256: '0'.repeat(64) } } })).toThrow(/sha mismatch/);
    expect(() => buildDoorsOverview({ ...ALL, openfoodfacts: { ...openfoodfacts, readback: { ...openfoodfacts.readback, catalogSha256: '0'.repeat(64) } } })).toThrow(/sha mismatch/);
    expect(() => buildDoorsOverview({ ...ALL, cleveland: { ...cleveland, readback: { ...cleveland.readback, catalogSha256: '0'.repeat(64) } } })).toThrow(/sha mismatch/);
    // iTunes/UK/Wikidata/GitHub登记造假:草案冒充/假送判/假验收/计数造假→抛,不垫数
    for (const patch of [{ status: 'draft-not-sent' }, { sendJudge: 'ready' }, { accepted: true }, { sampleCount: 99 }]) {
      expect(() => buildDoorsOverview({ ...ALL, itunes: { ...itunes, catalog: { ...itunes.catalog, ...patch } } })).toThrow();
      expect(() => buildDoorsOverview({ ...ALL, ukpolice: { ...ukpolice, catalog: { ...ukpolice.catalog, ...patch } } })).toThrow();
      expect(() => buildDoorsOverview({ ...ALL, wikidata: { ...wikidata, catalog: { ...wikidata.catalog, ...patch } } })).toThrow();
      expect(() => buildDoorsOverview({ ...ALL, github: { ...github, catalog: { ...github.catalog, ...patch } } })).toThrow();
    }
    expect(() => buildDoorsOverview({ ...ALL, itunes: { ...itunes, readback: { ...itunes.readback, catalogSha256: '0'.repeat(64) } } })).toThrow(/sha mismatch/);
    expect(() => buildDoorsOverview({ ...ALL, ukpolice: { ...ukpolice, readback: { ...ukpolice.readback, catalogSha256: '0'.repeat(64) } } })).toThrow(/sha mismatch/);
    expect(() => buildDoorsOverview({ ...ALL, wikidata: { ...wikidata, readback: { ...wikidata.readback, catalogSha256: '0'.repeat(64) } } })).toThrow(/sha mismatch/);
    expect(() => buildDoorsOverview({ ...ALL, github: { ...github, readback: { ...github.readback, catalogSha256: '0'.repeat(64) } } })).toThrow(/sha mismatch/);
    // GOV.UK/NVD/Nominatim/npm登记造假:草案冒充/假送判/假验收/计数造假→抛,不垫数
    for (const patch of [{ status: 'draft-not-sent' }, { sendJudge: 'ready' }, { accepted: true }, { sampleCount: 99 }]) {
      expect(() => buildDoorsOverview({ ...ALL, govuk: { ...govuk, catalog: { ...govuk.catalog, ...patch } } })).toThrow();
      expect(() => buildDoorsOverview({ ...ALL, nvd: { ...nvd, catalog: { ...nvd.catalog, ...patch } } })).toThrow();
      expect(() => buildDoorsOverview({ ...ALL, nominatim: { ...nominatim, catalog: { ...nominatim.catalog, ...patch } } })).toThrow();
      expect(() => buildDoorsOverview({ ...ALL, npm: { ...npm, catalog: { ...npm.catalog, ...patch } } })).toThrow();
    }
    expect(() => buildDoorsOverview({ ...ALL, govuk: { ...govuk, readback: { ...govuk.readback, catalogSha256: '0'.repeat(64) } } })).toThrow(/sha mismatch/);
    expect(() => buildDoorsOverview({ ...ALL, nvd: { ...nvd, readback: { ...nvd.readback, catalogSha256: '0'.repeat(64) } } })).toThrow(/sha mismatch/);
    expect(() => buildDoorsOverview({ ...ALL, nominatim: { ...nominatim, readback: { ...nominatim.readback, catalogSha256: '0'.repeat(64) } } })).toThrow(/sha mismatch/);
    expect(() => buildDoorsOverview({ ...ALL, npm: { ...npm, readback: { ...npm.readback, catalogSha256: '0'.repeat(64) } } })).toThrow(/sha mismatch/);
    // UK议会/TfL/EA洪水/FSA登记造假:草案冒充/假送判/假验收/计数造假→抛,不垫数
    for (const patch of [{ status: 'draft-not-sent' }, { sendJudge: 'ready' }, { accepted: true }, { sampleCount: 99 }]) {
      expect(() => buildDoorsOverview({ ...ALL, ukparliament: { ...ukparliament, catalog: { ...ukparliament.catalog, ...patch } } })).toThrow();
      expect(() => buildDoorsOverview({ ...ALL, tfl: { ...tfl, catalog: { ...tfl.catalog, ...patch } } })).toThrow();
      expect(() => buildDoorsOverview({ ...ALL, eafloods: { ...eafloods, catalog: { ...eafloods.catalog, ...patch } } })).toThrow();
      expect(() => buildDoorsOverview({ ...ALL, fsa: { ...fsa, catalog: { ...fsa.catalog, ...patch } } })).toThrow();
    }
    expect(() => buildDoorsOverview({ ...ALL, ukparliament: { ...ukparliament, readback: { ...ukparliament.readback, catalogSha256: '0'.repeat(64) } } })).toThrow(/sha mismatch/);
    expect(() => buildDoorsOverview({ ...ALL, tfl: { ...tfl, readback: { ...tfl.readback, catalogSha256: '0'.repeat(64) } } })).toThrow(/sha mismatch/);
    expect(() => buildDoorsOverview({ ...ALL, eafloods: { ...eafloods, readback: { ...eafloods.readback, catalogSha256: '0'.repeat(64) } } })).toThrow(/sha mismatch/);
    expect(() => buildDoorsOverview({ ...ALL, fsa: { ...fsa, readback: { ...fsa.readback, catalogSha256: '0'.repeat(64) } } })).toThrow(/sha mismatch/);
    // OpenLibrary/RIPEstat/CoinGecko/Wikimedia登记造假:草案冒充/假送判/假验收/计数造假→抛,不垫数
    for (const patch of [{ status: 'draft-not-sent' }, { sendJudge: 'ready' }, { accepted: true }, { sampleCount: 99 }]) {
      expect(() => buildDoorsOverview({ ...ALL, openlibrary: { ...openlibrary, catalog: { ...openlibrary.catalog, ...patch } } })).toThrow();
      expect(() => buildDoorsOverview({ ...ALL, ripestat: { ...ripestat, catalog: { ...ripestat.catalog, ...patch } } })).toThrow();
      expect(() => buildDoorsOverview({ ...ALL, coingecko: { ...coingecko, catalog: { ...coingecko.catalog, ...patch } } })).toThrow();
      expect(() => buildDoorsOverview({ ...ALL, wikimedia: { ...wikimedia, catalog: { ...wikimedia.catalog, ...patch } } })).toThrow();
    }
    expect(() => buildDoorsOverview({ ...ALL, openlibrary: { ...openlibrary, readback: { ...openlibrary.readback, catalogSha256: '0'.repeat(64) } } })).toThrow(/sha mismatch/);
    expect(() => buildDoorsOverview({ ...ALL, ripestat: { ...ripestat, readback: { ...ripestat.readback, catalogSha256: '0'.repeat(64) } } })).toThrow(/sha mismatch/);
    expect(() => buildDoorsOverview({ ...ALL, coingecko: { ...coingecko, readback: { ...coingecko.readback, catalogSha256: '0'.repeat(64) } } })).toThrow(/sha mismatch/);
    expect(() => buildDoorsOverview({ ...ALL, wikimedia: { ...wikimedia, readback: { ...wikimedia.readback, catalogSha256: '0'.repeat(64) } } })).toThrow(/sha mismatch/);
    // MET Norway/MLB/METAR登记造假:草案冒充/假送判/假验收/计数造假→抛,不垫数
    for (const patch of [{ status: 'draft-not-sent' }, { sendJudge: 'ready' }, { accepted: true }, { sampleCount: 99 }]) {
      expect(() => buildDoorsOverview({ ...ALL, metno: { ...metno, catalog: { ...metno.catalog, ...patch } } })).toThrow();
      expect(() => buildDoorsOverview({ ...ALL, mlb: { ...mlb, catalog: { ...mlb.catalog, ...patch } } })).toThrow();
      expect(() => buildDoorsOverview({ ...ALL, awcmetar: { ...awcmetar, catalog: { ...awcmetar.catalog, ...patch } } })).toThrow();
    }
    expect(() => buildDoorsOverview({ ...ALL, metno: { ...metno, readback: { ...metno.readback, catalogSha256: '0'.repeat(64) } } })).toThrow(/sha mismatch/);
    expect(() => buildDoorsOverview({ ...ALL, mlb: { ...mlb, readback: { ...mlb.readback, catalogSha256: '0'.repeat(64) } } })).toThrow(/sha mismatch/);
    expect(() => buildDoorsOverview({ ...ALL, awcmetar: { ...awcmetar, readback: { ...awcmetar.readback, catalogSha256: '0'.repeat(64) } } })).toThrow(/sha mismatch/);
  });
});
