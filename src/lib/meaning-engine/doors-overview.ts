// 意义引擎三十六门总览核（CMD254 真链更新·liudi-real-s4ba-1225）
// 汇总二十四槽:arXiv/Crossref/EuropePMC/WorldBank/USGS/SEC/Treasury/GBIF/PubChem/FEMA/
// Eurostat/ClinicalTrials/openFDA/FederalRegister/LOC/NWS/BLS/USAspending/NASA/NOAA/CDC/EPA/
// WHO GHO/GB Carbon Intensity/UniProt/NHTSA vPIC/Open Food Facts/Cleveland Museum of Art/
// Apple iTunes Search/UK Police/Wikidata/GitHub Repos/GOV.UK Bank Holidays/NVD CVE/Nominatim/npm Registry。
// 三十六门实证均已正式登记送判 ready,逐门走各自真链总装/补维判定对账真证据
// (同一 catalogSha256 与条目序),不垫数:USAspending/EPA 已由登记初判接线真链
// (USAspending 真读+机构补维后 7pass/1pending 许可维,EPA 8/8 pass),
// WHO/碳强度/UniProt/食品/克利夫兰/iTunes/UK警队/Wikidata/GitHub仓库/GOV.UK假日/NVD/Nominatim/npm真链总装 8/8 pass,NHTSA 7pass/1pending 许可维;
// 八维 pending 仅 SEC/USAspending/NHTSA 许可维。
// 口径诚实:USGS countDefaultWindow/SEC recentCount/GBIF/LOC/NWS/BLS/NASA 查询命中/
// NOAA 水位站类型口径/WHO 英文指标口径/USAspending/EPA/碳强度不回总数/
// UniProt reviewed人类/NHTSA乘用车品牌/食品chocolates品类/克利夫兰has_image查询口径/
// iTunes/Wikidata limit截断不回总数/UK警队forces清单44/GitHub查询92/GOV.UK三区合计253/NVD openssl查询734/Nominatim limit截断/npm react查询580852,
// totalResults=null 单列 queryScopedCount;CDC 10868 为
// 数据集 bi63-dtpu count(*) 全集计入;三十六槽 delivered 恒 false
// (未经 gw 真发出),chainClosed 恒 false;造假(假送达/假验收/计数造假/sha对不上)直接抛。
import { assembleArxivTrueChain, type TrueChainInput } from './arxiv-true-chain';
import { assembleCrossrefTrueChain } from './crossref-true-chain';
import { judgeCrossrefBawei } from './crossref-bawei-verdict';
import type { CrossrefCatalogCard } from './crossref-catalog-card';
import type { CrossrefTrueReadback } from './crossref-true-readback';
import type { CrossrefAuthorEvidence } from './crossref-author-affiliation';
import { assembleEuropePmcTrueChain } from './europepmc-true-chain';
import type { EuropePmcCatalogCard } from './europepmc-catalog-card';
import type { EuropePmcTrueReadback } from './europepmc-true-readback';
import { assembleWorldBankTrueChain } from './worldbank-true-chain';
import { judgeWorldBankBaweiUpdated } from './worldbank-bawei-verdict';
import type { WorldBankCatalogCard } from './worldbank-catalog-card';
import type { WorldBankTrueReadback } from './worldbank-true-readback';
import type { WorldBankLicenseDoc } from './worldbank-license-check';
import type { WorldBankInstitutionLicenseDoc } from './worldbank-institution-license';
import { assembleUsgsTrueChain } from './usgs-true-chain';
import { judgeUsgsBaweiUpdated } from './usgs-bawei-verdict';
import type { UsgsCatalogCard } from './usgs-catalog-card';
import type { UsgsTrueReadback } from './usgs-true-readback';
import type { UsgsLicenseDoc } from './usgs-license-check';
import type { UsgsReprobeDoc } from './usgs-institution-license-reprobe';
import type { UsgsInstitutionLicenseSupplementDoc } from './usgs-institution-license-supplement';
import type { SecEdgarCatalogCard } from './sec-edgar-catalog-card';
import { assembleSecTrueChain } from './sec-edgar-true-chain';
import type { SecLicenseDoc } from './sec-edgar-license-check';
import type { SecTrueReadback } from './sec-edgar-true-readback';
import type { TreasuryCatalogCard } from './treasury-catalog-card';
import { assembleTreasuryTrueChain } from './treasury-true-chain';
import type { TreasuryLicenseDoc } from './treasury-license-check';
import type { TreasuryTrueReadback } from './treasury-true-readback';
import { assembleGbifTrueChain } from './gbif-true-chain';
import type { GbifCatalogCard } from './gbif-catalog-card';
import type { GbifLicenseDoc } from './gbif-license-check';
import type { GbifTrueReadback } from './gbif-true-readback';
import { assemblePubchemTrueChain } from './pubchem-true-chain';
import type { PubchemCatalogCard } from './pubchem-catalog-card';
import { assembleFemaTrueChain } from './fema-true-chain';
import type { FemaCatalogCard } from './fema-catalog-card';
import { assembleEurostatTrueChain } from './eurostat-true-chain';
import type { EurostatCatalogCard } from './eurostat-catalog-card';
import { assembleClinicalTrialsTrueChain } from './clinicaltrials-true-chain';
import type { ClinicalTrialsCatalogCard } from './clinicaltrials-catalog-card';
import { assembleOpenFdaTrueChain } from './openfda-true-chain';
import type { OpenFdaCatalogCard } from './openfda-catalog-card';
import { assembleFederalRegisterTrueChain } from './federalregister-true-chain';
import type { FederalRegisterCatalogCard } from './federalregister-catalog-card';
import { assembleLocTrueChain } from './loc-true-chain';
import type { LocCatalogCard } from './loc-catalog-card';
import { assembleNwsTrueChain } from './nws-alerts-true-chain';
import type { NwsAlertsCatalogCard } from './nws-alerts-catalog-card';
import { assembleBlsTrueChain } from './bls-labor-true-chain';
import type { BlsLaborCatalogCard } from './bls-labor-catalog-card';
import { assembleUsaspendingTrueChain } from './usaspending-true-chain';
import type { UsaspendingCatalogCard } from './usaspending-catalog-card';
import { assembleNasaTrueChain } from './nasa-images-true-chain';
import type { NasaImagesCatalogCard } from './nasa-images-catalog-card';
import { assembleNoaaTrueChain } from './noaa-tides-true-chain';
import type { NoaaTidesCatalogCard } from './noaa-tides-catalog-card';
import { assembleCdcTrueChain } from './cdc-mortality-true-chain';
import type { CdcMortalityCatalogCard } from './cdc-mortality-catalog-card';
import { assembleEpaTrueChain } from './epa-tri-true-chain';
import type { EpaTriCatalogCard } from './epa-tri-catalog-card';
import { assembleWhoGhoTrueChain } from './who-gho-true-chain';
import type { WhoGhoCatalogCard } from './who-gho-catalog-card';
import { assembleCarbonIntensityTrueChain } from './carbon-intensity-true-chain';
import type { CarbonIntensityCatalogCard } from './carbon-intensity-catalog-card';
import { assembleUniprotTrueChain } from './uniprot-true-chain';
import type { UniprotCatalogCard } from './uniprot-catalog-card';
import { assembleNhtsaVpicTrueChain } from './nhtsa-vpic-true-chain';
import type { NhtsaVpicCatalogCard } from './nhtsa-vpic-catalog-card';
import { assembleOpenFoodFactsTrueChain } from './open-food-facts-true-chain';
import type { OpenFoodFactsCatalogCard } from './open-food-facts-catalog-card';
import { assembleClevelandArtTrueChain } from './cleveland-art-true-chain';
import type { ClevelandArtCatalogCard } from './cleveland-art-catalog-card';
import { assembleItunesSearchTrueChain } from './itunes-search-true-chain';
import type { ItunesSearchCatalogCard } from './itunes-search-catalog-card';
import { assembleUkPoliceTrueChain } from './uk-police-true-chain';
import type { UkPoliceCatalogCard } from './uk-police-catalog-card';
import { assembleWikidataTrueChain } from './wikidata-true-chain';
import type { WikidataCatalogCard } from './wikidata-catalog-card';
import { assembleGithubReposTrueChain } from './github-repos-true-chain';
import type { GithubReposCatalogCard } from './github-repos-catalog-card';
import { assembleGovukBankHolidaysTrueChain } from './govuk-bank-holidays-true-chain';
import type { GovukBankHolidaysCatalogCard } from './govuk-bank-holidays-catalog-card';
import { assembleNvdCveTrueChain } from './nvd-cve-true-chain';
import type { NvdCveCatalogCard } from './nvd-cve-catalog-card';
import { assembleNominatimTrueChain } from './nominatim-true-chain';
import type { NominatimCatalogCard } from './nominatim-catalog-card';
import { assembleNpmTrueChain } from './npm-registry-true-chain';
import type { NpmCatalogCard } from './npm-registry-catalog-card';
import { assembleUkParliamentMembersTrueChain } from './uk-parliament-members-true-chain';
import type { UkParliamentMembersCatalogCard } from './uk-parliament-members-catalog-card';
import { assembleTflTubeTrueChain } from './tfl-tube-true-chain';
import type { TflTubeCatalogCard } from './tfl-tube-catalog-card';
import { assembleEaFloodsTrueChain } from './ea-floods-true-chain';
import type { EaFloodsCatalogCard } from './ea-floods-catalog-card';
import { assembleFsaRatingsTrueChain } from './fsa-ratings-true-chain';
import type { FsaRatingsCatalogCard } from './fsa-ratings-catalog-card';
import { assembleOpenLibraryTrueChain } from './openlibrary-true-chain';
import type { OpenLibraryCatalogCard } from './openlibrary-catalog-card';
import { assembleRipestatTrueChain } from './ripestat-announced-prefixes-true-chain';
import type { RipestatCatalogCard } from './ripestat-announced-prefixes-catalog-card';
import { assembleCoingeckoPriceTrueChain } from './coingecko-price-true-chain';
import type { CoingeckoPriceCatalogCard } from './coingecko-price-catalog-card';
import { assembleWikimediaPageviewsTrueChain } from './wikimedia-pageviews-true-chain';
import type { WikimediaPageviewsCatalogCard } from './wikimedia-pageviews-catalog-card';
import { assembleMetnoLocationforecastTrueChain } from './metno-locationforecast-true-chain';
import type { MetnoLocationforecastCatalogCard } from './metno-locationforecast-catalog-card';
import { assembleMlbTeamsTrueChain } from './mlb-teams-true-chain';
import type { MlbTeamsCatalogCard } from './mlb-teams-catalog-card';
import { assembleAwcMetarTrueChain } from './awc-metar-true-chain';
import type { AwcMetarCatalogCard } from './awc-metar-catalog-card';
import { assembleCratesIoTrueChain } from './crates-io-true-chain';
import type { CratesIoCatalogCard } from './crates-io-catalog-card';
import { assembleINaturalistTrueChain } from './inaturalist-observations-true-chain';
import type { INaturalistCatalogCard } from './inaturalist-observations-catalog-card';
import { assembleChemblTrueChain } from './chembl-molecule-true-chain';
import type { ChemblCatalogCard } from './chembl-molecule-catalog-card';
import { assembleDataCiteTrueChain } from './datacite-dois-true-chain';
import type { DataCiteCatalogCard } from './datacite-dois-catalog-card';
import { assembleGleifTrueChain } from './gleif-lei-records-true-chain';
import type { GleifCatalogCard } from './gleif-lei-records-catalog-card';
import { assembleOrcidTrueChain } from './orcid-expanded-search-true-chain';
import type { OrcidCatalogCard } from './orcid-expanded-search-catalog-card';
import { assembleInternetArchiveTrueChain } from './internet-archive-true-chain';
import type { InternetArchiveCatalogCard } from './internet-archive-catalog-card';
import { assembleDoajTrueChain } from './doaj-articles-true-chain';
import type { DoajArticlesCatalogCard } from './doaj-articles-catalog-card';
import { assembleRorTrueChain } from './ror-organizations-true-chain';
import type { RorOrganizationsCatalogCard } from './ror-organizations-catalog-card';
import { assembleHdxTrueChain } from './hdx-datasets-true-chain';
import type { HdxDatasetsCatalogCard } from './hdx-datasets-catalog-card';
import { assembleAdviceSlipSearchTrueChain } from './adviceslip-search-true-chain';
import type { AdviceSlipSearchCatalogCard } from './adviceslip-search-catalog-card';
import { assembleAgifyNameAgeTrueChain } from './agify-name-age-true-chain';
import type { AgifyNameAgeCatalogCard } from './agify-name-age-catalog-card';
import { assembleArchLinuxTrueChain } from './archlinux-packages-true-chain';
import type { ArchLinuxCatalogCard } from './archlinux-packages-catalog-card';
import { assembleArticArtworksTrueChain } from './artic-artworks-true-chain';
import type { ArticArtworksCatalogCard } from './artic-artworks-catalog-card';
import { assembleBiorxivPreprintsTrueChain } from './biorxiv-preprints-true-chain';
import type { BiorxivPreprintsCatalogCard } from './biorxiv-preprints-catalog-card';
import { assembleBitbucketRepositoriesTrueChain } from './bitbucket-repositories-true-chain';
import type { BitbucketRepositoriesCatalogCard } from './bitbucket-repositories-catalog-card';
import { assembleBrightskySourcesTrueChain } from './brightsky-sources-true-chain';
import type { BrightskySourcesCatalogCard } from './brightsky-sources-catalog-card';
import { assembleCanadaOpenDataPackagesTrueChain } from './canada-open-data-packages-true-chain';
import type { CanadaOpenDataPackagesCatalogCard } from './canada-open-data-packages-catalog-card';
import { assembleCatalogueOfLifeTrueChain } from './catalogue-of-life-datasets-true-chain';
import type { CatalogueOfLifeDatasetsCatalogCard } from './catalogue-of-life-datasets-catalog-card';
import { assembleCatFactBreedsTrueChain } from './catfact-breeds-true-chain';
import type { CatFactBreedsCatalogCard } from './catfact-breeds-catalog-card';
import { assembleCelestrakStationsTrueChain } from './celestrak-stations-true-chain';
import type { CelestrakStationsCatalogCard } from './celestrak-stations-catalog-card';
import { assembleCernOpendataTrueChain } from './cern-opendata-records-true-chain';
import type { CernOpendataCatalogCard } from './cern-opendata-records-catalog-card';
import { assembleCfpbTrueChain } from './cfpb-complaints-true-chain';
import type { CfpbComplaintsCatalogCard } from './cfpb-complaints-catalog-card';
import { assembleChesscomLeaderboardsTrueChain } from './chesscom-leaderboards-true-chain';
import type { ChesscomLeaderboardsCatalogCard } from './chesscom-leaderboards-catalog-card';
import { assembleChucknorrisCategoriesTrueChain } from './chucknorris-categories-true-chain';
import type { ChucknorrisCategoriesCatalogCard } from './chucknorris-categories-catalog-card';
import { assembleCisaKevTrueChain } from './cisa-kev-true-chain';
import type { CisaKevCatalogCard } from './cisa-kev-catalog-card';
import { assembleCityBikesTrueChain } from './citybikes-networks-true-chain';
import type { CityBikesCatalogCard } from './citybikes-networks-catalog-card';
import { assembleClinicalTablesRxTermsTrueChain } from './clinicaltables-rxterms-true-chain';
import type { ClinicalTablesRxTermsCatalogCard } from './clinicaltables-rxterms-catalog-card';
import { assembleCmsProviderDatasetsTrueChain } from './cms-provider-datasets-true-chain';
import type { CmsProviderDatasetsCatalogCard } from './cms-provider-datasets-catalog-card';
import { assembleCodeforcesContestsTrueChain } from './codeforces-contests-true-chain';
import type { CodeforcesContestsCatalogCard } from './codeforces-contests-catalog-card';
import { assembleCoinbaseTrueChain } from './coinbase-currencies-true-chain';
import type { CoinbaseCurrenciesCatalogCard } from './coinbase-currencies-catalog-card';
import { assembleCoinpaprikaCoinsTrueChain } from './coinpaprika-coins-true-chain';
import type { CoinpaprikaCoinsCatalogCard } from './coinpaprika-coins-catalog-card';
import { assembleDailyMedTrueChain } from './dailymed-spls-true-chain';
import type { DailyMedSplsCatalogCard } from './dailymed-spls-catalog-card';
import { assembleDataGouvFrDatasetsTrueChain } from './datagouvfr-datasets-true-chain';
import type { DataGouvFrDatasetsCatalogCard } from './datagouvfr-datasets-catalog-card';
import { assembleDatagovsgAirTemperatureTrueChain } from './datagovsg-air-temperature-true-chain';
import type { DatagovsgAirTemperatureCatalogCard } from './datagovsg-air-temperature-catalog-card';
import { assembleDatagovukTrueChain } from './datagovuk-packages-true-chain';
import type { DatagovukCatalogCard } from './datagovuk-packages-catalog-card';
import { assembleDatamuseWordsTrueChain } from './datamuse-words-true-chain';
import type { DatamuseWordsCatalogCard } from './datamuse-words-catalog-card';
import { assembleDbnomicsTrueChain } from './dbnomics-datasets-true-chain';
import type { DbnomicsDatasetsCatalogCard } from './dbnomics-datasets-catalog-card';
import { assembleDbpediaTrueChain } from './dbpedia-cities-true-chain';
import type { DbpediaCatalogCard } from './dbpedia-cities-catalog-card';
import { assembleDeezerTrueChain } from './deezer-search-true-chain';
import type { DeezerCatalogCard } from './deezer-search-catalog-card';
import { assembleDefillamaChainsTrueChain } from './defillama-chains-true-chain';
import type { DefillamaChainsCatalogCard } from './defillama-chains-catalog-card';
import { assembleDevToArticlesTrueChain } from './devto-articles-true-chain';
import type { DevToArticlesCatalogCard } from './devto-articles-catalog-card';
import { assembleDictionaryApiEntriesTrueChain } from './dictionaryapi-entries-true-chain';
import type { DictionaryApiEntriesCatalogCard } from './dictionaryapi-entries-catalog-card';
import { assembleDigimonTrueChain } from './digimon-true-chain';
import type { DigimonCatalogCard } from './digimon-catalog-card';
import { assembleDisneyCharactersTrueChain } from './disney-characters-true-chain';
import type { DisneyCharactersCatalogCard } from './disney-characters-catalog-card';
import { assembleDockerHubRepositoriesTrueChain } from './docker-hub-repositories-true-chain';
import type { DockerHubRepositoriesCatalogCard } from './docker-hub-repositories-catalog-card';
import { assembleDogapiBreedsTrueChain } from './dogapi-breeds-true-chain';
import type { DogapiBreedsCatalogCard } from './dogapi-breeds-catalog-card';
import { assembleEbiOlsTrueChain } from './ebi-ols-ontologies-true-chain';
import type { EbiOlsOntologiesCatalogCard } from './ebi-ols-ontologies-catalog-card';
import { assembleEcbIcpHicpTrueChain } from './ecb-icp-hicp-true-chain';
import type { EcbIcpHicpCatalogCard } from './ecb-icp-hicp-catalog-card';
import { assembleEcccClimateStationsTrueChain } from './eccc-climate-stations-true-chain';
import type { EcccClimateStationsCatalogCard } from './eccc-climate-stations-catalog-card';
import { assembleEcfrTitlesTrueChain } from './ecfr-titles-true-chain';
import type { EcfrTitlesCatalogCard } from './ecfr-titles-catalog-card';
import { assembleEmojihubTrueChain } from './emojihub-true-chain';
import type { EmojihubCatalogCard } from './emojihub-catalog-card';
import { assembleEndoflifePythonTrueChain } from './endoflife-python-true-chain';
import type { EndoflifePythonCatalogCard } from './endoflife-python-catalog-card';
import { assembleEnsemblTrueChain } from './ensembl-species-true-chain';
import type { EnsemblSpeciesCatalogCard } from './ensembl-species-catalog-card';
import { assembleEolTrueChain } from './eol-search-true-chain';
import type { EolCatalogCard } from './eol-search-catalog-card';
import { assembleEonetTrueChain } from './eonet-events-true-chain';
import type { EonetCatalogCard } from './eonet-events-catalog-card';
import { assembleExchangerateRatesTrueChain } from './exchangerate-rates-true-chain';
import type { ExchangerateRatesCatalogCard } from './exchangerate-rates-catalog-card';
import { assembleExoplanetArchivePsTrueChain } from './exoplanet-archive-ps-true-chain';
import type { ExoplanetArchivePsCatalogCard } from './exoplanet-archive-ps-catalog-card';
import { assembleFbiWantedTrueChain } from './fbi-wanted-true-chain';
import type { FbiWantedCatalogCard } from './fbi-wanted-catalog-card';
import { assembleFdicTrueChain } from './fdic-institutions-true-chain';
import type { FdicInstitutionsCatalogCard } from './fdic-institutions-catalog-card';
import { assembleFirstEpssTrueChain } from './first-epss-true-chain';
import type { FirstEpssCatalogCard } from './first-epss-catalog-card';
import { assembleFlathubPopularAppsTrueChain } from './flathub-popular-apps-true-chain';
import type { FlathubPopularAppsCatalogCard } from './flathub-popular-apps-catalog-card';
import { assembleFrankfurterCurrenciesTrueChain } from './frankfurter-currencies-true-chain';
import type { FrankfurterCurrenciesCatalogCard } from './frankfurter-currencies-catalog-card';
import { assembleFruityviceFruitsTrueChain } from './fruityvice-fruits-true-chain';
import type { FruityviceFruitsCatalogCard } from './fruityvice-fruits-catalog-card';
import { assembleGenderizeNameGenderTrueChain } from './genderize-name-gender-true-chain';
import type { GenderizeNameGenderCatalogCard } from './genderize-name-gender-catalog-card';
import { assembleGeonetQuakesTrueChain } from './geonet-quakes-true-chain';
import type { GeonetQuakesCatalogCard } from './geonet-quakes-catalog-card';
import { assembleGhibliFilmsTrueChain } from './ghibli-films-true-chain';
import type { GhibliFilmsCatalogCard } from './ghibli-films-catalog-card';
import { assembleGitlabTrueChain } from './gitlab-projects-true-chain';
import type { GitlabCatalogCard } from './gitlab-projects-catalog-card';
import { assembleGoogleDnsResolveTrueChain } from './google-dns-resolve-true-chain';
import type { GoogleDnsResolveCatalogCard } from './google-dns-resolve-catalog-card';
import { assembleGutendexTrueChain } from './gutendex-books-true-chain';
import type { GutendexCatalogCard } from './gutendex-books-catalog-card';
import { assembleGvpTrueChain } from './gvp-volcanoes-true-chain';
import type { GvpCatalogCard } from './gvp-volcanoes-catalog-card';
import { assembleHalTrueChain } from './hal-search-true-chain';
import type { HalCatalogCard } from './hal-search-catalog-card';
import { assembleHexTrueChain } from './hex-packages-true-chain';
import type { HexCatalogCard } from './hex-packages-catalog-card';
import { assembleHgncSymbolSearchTrueChain } from './hgnc-symbol-search-true-chain';
import type { HgncSymbolSearchCatalogCard } from './hgnc-symbol-search-catalog-card';
import { assembleHipolabsUniversitiesTrueChain } from './hipolabs-universities-true-chain';
import type { HipolabsUniversitiesCatalogCard } from './hipolabs-universities-catalog-card';
import { assembleHkoRainfallTrueChain } from './hko-rainfall-true-chain';
import type { HkoRainfallCatalogCard } from './hko-rainfall-catalog-card';
import { assembleHnTrueChain } from './hn-algolia-search-true-chain';
import type { HnCatalogCard } from './hn-algolia-search-catalog-card';
import { assembleHuggingFaceTrueChain } from './huggingface-models-true-chain';
import type { HuggingFaceCatalogCard } from './huggingface-models-catalog-card';
import { assembleIbgeEstadosTrueChain } from './ibge-estados-true-chain';
import type { IbgeEstadosCatalogCard } from './ibge-estados-catalog-card';
import { assembleImfIndicatorsTrueChain } from './imf-indicators-true-chain';
import type { ImfIndicatorsCatalogCard } from './imf-indicators-catalog-card';
import { assembleInspireTrueChain } from './inspire-literature-true-chain';
import type { InspireLiteratureCatalogCard } from './inspire-literature-catalog-card';
import { assembleItisCommonNameSearchTrueChain } from './itis-common-name-search-true-chain';
import type { ItisCommonNameSearchCatalogCard } from './itis-common-name-search-catalog-card';
import { assembleJmaForecastTrueChain } from './jma-forecast-true-chain';
import type { JmaForecastCatalogCard } from './jma-forecast-catalog-card';
import { assembleJokeapiTrueChain } from './jokeapi-true-chain';
import type { JokeapiCatalogCard } from './jokeapi-catalog-card';
import { assembleJolpicaTrueChain } from './jolpica-f1-drivers-true-chain';
import type { JolpicaCatalogCard } from './jolpica-f1-drivers-catalog-card';
import { assembleJplCadTrueChain } from './jpl-cad-true-chain';
import type { JplCadCatalogCard } from './jpl-cad-catalog-card';
import { assembleKeggPathwayHsaTrueChain } from './kegg-pathway-hsa-true-chain';
import type { KeggPathwayHsaCatalogCard } from './kegg-pathway-hsa-catalog-card';
import { assembleKrakenTickerTrueChain } from './kraken-ticker-true-chain';
import type { KrakenTickerCatalogCard } from './kraken-ticker-catalog-card';
import { assembleLanguagetoolLanguagesTrueChain } from './languagetool-languages-true-chain';
import type { LanguagetoolLanguagesCatalogCard } from './languagetool-languages-catalog-card';
import { assembleLaunchLibraryTrueChain } from './launchlibrary-upcoming-true-chain';
import type { LaunchLibraryCatalogCard } from './launchlibrary-upcoming-catalog-card';
import { assembleLichessLeaderboardTrueChain } from './lichess-leaderboard-true-chain';
import type { LichessLeaderboardCatalogCard } from './lichess-leaderboard-catalog-card';
import { assembleMangaDexMangaTrueChain } from './mangadex-manga-true-chain';
import type { MangaDexMangaCatalogCard } from './mangadex-manga-catalog-card';
import { assembleMavenSearchTrueChain } from './maven-search-true-chain';
import type { MavenSearchCatalogCard } from './maven-search-catalog-card';
import { assembleMempoolMiningPoolsTrueChain } from './mempool-mining-pools-true-chain';
import type { MempoolMiningPoolsCatalogCard } from './mempool-mining-pools-catalog-card';
import { assembleMeshDescriptorTrueChain } from './mesh-descriptor-true-chain';
import type { MeshDescriptorCatalogCard } from './mesh-descriptor-catalog-card';
import { assembleMetDepartmentsTrueChain } from './met-departments-true-chain';
import type { MetDepartmentsCatalogCard } from './met-departments-catalog-card';
import { assembleMetacpanTrueChain } from './metacpan-releases-true-chain';
import type { MetacpanCatalogCard } from './metacpan-releases-catalog-card';
import { assembleMetmuseumCollectionSearchTrueChain } from './metmuseum-collection-search-true-chain';
import type { MetmuseumCollectionSearchCatalogCard } from './metmuseum-collection-search-catalog-card';
import { assembleMozillaAddonsSearchTrueChain } from './mozilla-addons-search-true-chain';
import type { MozillaAddonsSearchCatalogCard } from './mozilla-addons-search-catalog-card';
import { assembleMusicBrainzArtistsTrueChain } from './musicbrainz-artists-true-chain';
import type { MusicBrainzArtistsCatalogCard } from './musicbrainz-artists-catalog-card';
import { assembleNagerHolidaysTrueChain } from './nager-holidays-true-chain';
import type { NagerHolidaysCatalogCard } from './nager-holidays-catalog-card';
import { assembleNationalizeNameTrueChain } from './nationalize-name-true-chain';
import type { NationalizeNameCatalogCard } from './nationalize-name-catalog-card';
import { assembleNbpRatesTrueChain } from './nbp-rates-true-chain';
import type { NbpRatesCatalogCard } from './nbp-rates-catalog-card';
import { assembleNcbiEinfoTrueChain } from './ncbi-einfo-true-chain';
import type { NcbiEinfoCatalogCard } from './ncbi-einfo-catalog-card';
import { assembleNhlStandingsTrueChain } from './nhl-standings-true-chain';
import type { NhlStandingsCatalogCard } from './nhl-standings-catalog-card';
import { assembleNobelPrizesTrueChain } from './nobel-prizes-true-chain';
import type { NobelPrizesCatalogCard } from './nobel-prizes-catalog-card';
import { assembleNodejsDistTrueChain } from './nodejs-dist-true-chain';
import type { NodejsDistCatalogCard } from './nodejs-dist-catalog-card';
import { assembleNsfAwardsTrueChain } from './nsf-awards-true-chain';
import type { NsfAwardsCatalogCard } from './nsf-awards-catalog-card';
import { assembleNugetSearchTrueChain } from './nuget-search-true-chain';
import type { NugetSearchCatalogCard } from './nuget-search-catalog-card';
import { assembleNyc311TrueChain } from './nyc311-requests-true-chain';
import type { Nyc311CatalogCard } from './nyc311-requests-catalog-card';
import { assembleNyfedRefRatesTrueChain } from './nyfed-ref-rates-true-chain';
import type { NyfedRefRatesCatalogCard } from './nyfed-ref-rates-catalog-card';
import { assembleObisTrueChain } from './obis-occurrence-true-chain';
import type { ObisCatalogCard } from './obis-occurrence-catalog-card';
import { assembleOnsTrueChain } from './ons-datasets-true-chain';
import type { OnsCatalogCard } from './ons-datasets-catalog-card';
import { assembleOpenaireTrueChain } from './openaire-publications-true-chain';
import type { OpenaireCatalogCard } from './openaire-publications-catalog-card';
import { assembleOpenalexWorksTrueChain } from './openalex-works-true-chain';
import type { OpenalexWorksCatalogCard } from './openalex-works-catalog-card';
import { assembleOpendotaHeroesTrueChain } from './opendota-heroes-true-chain';
import type { OpendotaHeroesCatalogCard } from './opendota-heroes-catalog-card';
import { assembleOpenligadbLeaguesTrueChain } from './openligadb-leagues-true-chain';
import type { OpenligadbLeaguesCatalogCard } from './openligadb-leagues-catalog-card';
import { assembleOpenMeteoGeocodingTrueChain } from './openmeteo-geocoding-true-chain';
import type { OpenMeteoGeocodingCatalogCard } from './openmeteo-geocoding-catalog-card';
import { assembleOpensensemapBoxesTrueChain } from './opensensemap-boxes-true-chain';
import type { OpensensemapBoxesCatalogCard } from './opensensemap-boxes-catalog-card';
import { assembleOpenskyStatesTrueChain } from './opensky-states-true-chain';
import type { OpenskyStatesCatalogCard } from './opensky-states-catalog-card';
import { assembleOpenTdbCountsTrueChain } from './opentdb-counts-true-chain';
import type { OpenTdbCountsCatalogCard } from './opentdb-counts-catalog-card';
import { assembleOpentopodataSrtm90mElevationTrueChain } from './opentopodata-srtm90m-elevation-true-chain';
import type { OpentopodataSrtm90mElevationCatalogCard } from './opentopodata-srtm90m-elevation-catalog-card';
import { assembleOptimadeStructuresTrueChain } from './optimade-structures-true-chain';
import type { OptimadeStructuresCatalogCard } from './optimade-structures-catalog-card';
import { assembleOsrmRouteDrivingTrueChain } from './osrm-route-driving-true-chain';
import type { OsrmRouteDrivingCatalogCard } from './osrm-route-driving-catalog-card';
import { assemblePackagistSearchTrueChain } from './packagist-search-true-chain';
import type { PackagistSearchCatalogCard } from './packagist-search-catalog-card';
import { assemblePaleobiodbTrueChain } from './paleobiodb-occurrences-true-chain';
import type { PaleobiodbOccurrencesCatalogCard } from './paleobiodb-occurrences-catalog-card';
import { assemblePeeringdbNetworksTrueChain } from './peeringdb-networks-true-chain';
import type { PeeringdbNetworksCatalogCard } from './peeringdb-networks-catalog-card';
import { assemblePicsumTrueChain } from './picsum-true-chain';
import type { PicsumCatalogCard } from './picsum-catalog-card';
import { assemblePlosTrueChain } from './plos-search-true-chain';
import type { PlosCatalogCard } from './plos-search-catalog-card';
import { assemblePoetryDbAuthorsTrueChain } from './poetrydb-authors-true-chain';
import type { PoetryDbAuthorsCatalogCard } from './poetrydb-authors-catalog-card';
import { assemblePokeapiTrueChain } from './pokeapi-pokemon-true-chain';
import type { PokeapiPokemonCatalogCard } from './pokeapi-pokemon-catalog-card';
import { assemblePostcodesUkTrueChain } from './postcodes-uk-true-chain';
import type { PostcodesUkCatalogCard } from './postcodes-uk-catalog-card';
import { assemblePubmedEsearchTrueChain } from './pubmed-esearch-true-chain';
import type { PubmedEsearchCatalogCard } from './pubmed-esearch-catalog-card';
import { assemblePypiTrueChain } from './pypi-package-true-chain';
import type { PypiCatalogCard } from './pypi-package-catalog-card';
import { assembleRcsbTrueChain } from './rcsb-pdb-entries-true-chain';
import type { RcsbCatalogCard } from './rcsb-pdb-entries-catalog-card';
import { assembleReactomeTrueChain } from './reactome-search-true-chain';
import type { ReactomeCatalogCard } from './reactome-search-catalog-card';
import { assembleRickAndMortyCharactersTrueChain } from './rickandmorty-characters-true-chain';
import type { RickAndMortyCharactersCatalogCard } from './rickandmorty-characters-catalog-card';
import { assembleRubyGemsTrueChain } from './rubygems-search-true-chain';
import type { RubyGemsCatalogCard } from './rubygems-search-catalog-card';
import { assembleSampleapisCoffeeTrueChain } from './sampleapis-coffee-true-chain';
import type { SampleapisCoffeeCatalogCard } from './sampleapis-coffee-catalog-card';
import { assembleScryfallCardsSearchTrueChain } from './scryfall-cards-search-true-chain';
import type { ScryfallCardsSearchCatalogCard } from './scryfall-cards-search-catalog-card';
import { assembleSocrataTrueChain } from './socrata-catalog-true-chain';
import type { SocrataCatalogCard } from './socrata-catalog-catalog-card';
import { assembleSpaceflightArticlesTrueChain } from './spaceflight-articles-true-chain';
import type { SpaceflightArticlesCatalogCard } from './spaceflight-articles-catalog-card';
import { assembleSsbTrueChain } from './ssb-subjects-true-chain';
import type { SsbCatalogCard } from './ssb-subjects-catalog-card';
import { assembleSunriseSunsetTrueChain } from './sunrisesunset-solar-true-chain';
import type { SunriseSunsetCatalogCard } from './sunrisesunset-solar-catalog-card';
import { assembleSwapiStarshipsTrueChain } from './swapi-starships-true-chain';
import type { SwapiStarshipsCatalogCard } from './swapi-starships-catalog-card';
import { assembleSwpcTrueChain } from './swpc-alerts-true-chain';
import type { SwpcCatalogCard } from './swpc-alerts-catalog-card';
import { assembleUnComtradePreviewTrueChain } from './un-comtrade-preview-true-chain';
import type { UnComtradePreviewCatalogCard } from './un-comtrade-preview-catalog-card';
import { assembleUnSdgTrueChain } from './un-sdg-goals-true-chain';
import type { UnSdgGoalsCatalogCard } from './un-sdg-goals-catalog-card';
import { assembleUnhcrPopulationTrueChain } from './unhcr-population-true-chain';
import type { UnhcrPopulationCatalogCard } from './unhcr-population-catalog-card';
import { assembleUsgsWaterStreamflowTrueChain } from './usgs-water-streamflow-true-chain';
import type { UsgsWaterStreamflowCatalogCard } from './usgs-water-streamflow-catalog-card';
import { assembleVamTrueChain } from './vam-objects-true-chain';
import type { VamCatalogCard } from './vam-objects-catalog-card';
import { assembleWikipediaSearchTrueChain } from './wikipedia-search-true-chain';
import type { WikipediaSearchCatalogCard } from './wikipedia-search-catalog-card';
import { assembleWordpressPluginsTrueChain } from './wordpress-plugins-true-chain';
import type { WordpressPluginsCatalogCard } from './wordpress-plugins-catalog-card';
import { assembleWormsAphiaRecordsTrueChain } from './worms-aphia-records-true-chain';
import type { WormsAphiaRecordsCatalogCard } from './worms-aphia-records-catalog-card';
import { assembleYgoprodeckCardsTrueChain } from './ygoprodeck-cards-true-chain';
import type { YgoprodeckCardsCatalogCard } from './ygoprodeck-cards-catalog-card';
import { assembleZenodoTrueChain } from './zenodo-records-true-chain';
import type { ZenodoRecordsCatalogCard } from './zenodo-records-catalog-card';
import { assembleZippopotamPostalTrueChain } from './zippopotam-postal-true-chain';
import type { ZippopotamPostalCatalogCard } from './zippopotam-postal-catalog-card';
import { assembleTheCocktailDbSearchTrueChain } from './thecocktaildb-search-true-chain';
import type { TheCocktailDbSearchCatalogCard } from './thecocktaildb-search-catalog-card';
import { assembleTheMealDbSearchTrueChain } from './themealdb-search-true-chain';
import type { TheMealDbSearchCatalogCard } from './themealdb-search-catalog-card';
import { assembleTvmazeShowsTrueChain } from './tvmaze-shows-search-true-chain';
import type { TvmazeShowsCatalogCard } from './tvmaze-shows-search-catalog-card';
import { assembleUcscGenomesTrueChain } from './ucsc-genomes-true-chain';
import type { UcscGenomesCatalogCard } from './ucsc-genomes-catalog-card';

export type DoorSource = 'arxiv' | 'crossref' | 'europepmc' | 'worldbank' | 'usgs-earthquake' | 'sec-edgar' | 'us-treasury-fiscaldata' | 'gbif-occurrence' | 'pubchem-compound' | 'fema-disaster-declarations' | 'eurostat-demo-pjan' | 'clinicaltrials-gov-studies' | 'openfda-drug-enforcement' | 'federal-register-documents' | 'loc-search' | 'nws-alerts' | 'bls-labor' | 'usaspending' | 'nasa-images' | 'noaa-tides' | 'cdc-nchs-mortality' | 'epa-tri' | 'who-gho' | 'carbon-intensity-gb' | 'uniprot' | 'nhtsa-vpic' | 'open-food-facts' | 'cleveland-museum-of-art' | 'apple-itunes-search' | 'uk-police' | 'wikidata' | 'github-repos' | 'govuk-bank-holidays' | 'nvd-cve' | 'nominatim' | 'npm-registry' | 'uk-parliament-members' | 'tfl-tube-status' | 'ea-floods' | 'fsa-ratings' | 'openlibrary' | 'ripestat-announced-prefixes' | 'coingecko-price' | 'wikimedia-pageviews' | 'metno-locationforecast' | 'mlb-teams' | 'awc-metar' | 'crates-io' | 'inaturalist-observations' | 'chembl-molecule' | 'datacite-dois' | 'gleif-lei-records' | 'orcid-expanded-search' | 'internet-archive' | 'doaj-articles' | 'ror-organizations' | 'hdx-datasets' | 'adviceslip-search' | 'agify-name-age' | 'archlinux-packages' | 'artic-artworks' | 'biorxiv-preprints' | 'bitbucket-repositories' | 'brightsky-sources' | 'canada-open-data-packages' | 'catalogue-of-life-datasets' | 'catfact-breeds' | 'celestrak-stations' | 'cern-opendata-records' | 'cfpb-complaints' | 'chesscom-leaderboards' | 'chucknorris-categories' | 'cisa-kev' | 'citybikes-networks' | 'clinicaltables-rxterms' | 'cms-provider-datasets' | 'codeforces-contests' | 'coinbase-currencies' | 'coinpaprika-coins' | 'dailymed-spls' | 'datagouvfr-datasets' | 'datagovsg-air-temperature' | 'datagovuk-packages' | 'datamuse-words' | 'dbnomics-datasets' | 'dbpedia-cities' | 'deezer-search' | 'defillama-chains' | 'devto-articles' | 'dictionaryapi-entries' | 'digimon' | 'disney-characters' | 'docker-hub-repositories' | 'dogapi-breeds' | 'ebi-ols-ontologies' | 'ecb-icp-hicp' | 'eccc-climate-stations' | 'ecfr-titles' | 'emojihub' | 'endoflife-python' | 'ensembl-species' | 'eol-search' | 'eonet-events' | 'exchangerate-rates' | 'exoplanet-archive-ps' | 'fbi-wanted' | 'fdic-institutions' | 'first-epss' | 'flathub-popular-apps' | 'frankfurter-currencies' | 'fruityvice-fruits' | 'genderize-name-gender' | 'geonet-quakes' | 'ghibli-films' | 'gitlab-projects' | 'google-dns-resolve' | 'gutendex-books' | 'gvp-volcanoes' | 'hal-search' | 'hex-packages' | 'hgnc-symbol-search' | 'hipolabs-universities' | 'hko-rainfall' | 'hn-algolia-search' | 'huggingface-models' | 'ibge-estados' | 'imf-indicators' | 'inspire-literature' | 'itis-common-name-search' | 'jma-forecast' | 'jokeapi' | 'jolpica-f1-drivers' | 'jpl-cad' | 'kegg-pathway-hsa' | 'kraken-ticker' | 'languagetool-languages' | 'launchlibrary-upcoming' | 'lichess-leaderboard' | 'mangadex-manga' | 'maven-search' | 'mempool-mining-pools' | 'mesh-descriptor' | 'met-departments' | 'metacpan-releases' | 'metmuseum-collection-search' | 'mozilla-addons-search' | 'musicbrainz-artists' | 'nager-holidays' | 'nationalize-name' | 'nbp-rates' | 'ncbi-einfo' | 'nhl-standings' | 'nobel-prizes' | 'nodejs-dist' | 'nsf-awards' | 'nuget-search' | 'nyc311-requests' | 'nyfed-ref-rates' | 'obis-occurrence' | 'ons-datasets' | 'openaire-publications' | 'openalex-works' | 'opendota-heroes' | 'openligadb-leagues' | 'openmeteo-geocoding' | 'opensensemap-boxes' | 'opensky-states' | 'opentdb-counts' | 'opentopodata-srtm90m-elevation' | 'optimade-structures' | 'osrm-route-driving' | 'packagist-search' | 'paleobiodb-occurrences' | 'peeringdb-networks' | 'picsum' | 'plos-search' | 'poetrydb-authors' | 'pokeapi-pokemon' | 'postcodes-uk' | 'pubmed-esearch' | 'pypi-package' | 'rcsb-pdb-entries' | 'reactome-search' | 'rickandmorty-characters' | 'rubygems-search' | 'sampleapis-coffee' | 'scryfall-cards-search' | 'socrata-catalog' | 'spaceflight-articles' | 'ssb-subjects' | 'sunrisesunset-solar' | 'swapi-starships' | 'swpc-alerts' | 'un-comtrade-preview' | 'un-sdg-goals' | 'unhcr-population' | 'usgs-water-streamflow' | 'vam-objects' | 'wikipedia-search' | 'wordpress-plugins' | 'worms-aphia-records' | 'ygoprodeck-cards' | 'zenodo-records' | 'zippopotam-postal' | 'thecocktaildb-search' | 'themealdb-search' | 'tvmaze-shows-search' | 'ucsc-genomes';
export interface DoorOverview {
  source: DoorSource;
  door: 'official-open-api';
  endpoint: string | null;
  catalogState: 'registered' | 'draft-not-sent' | 'recon-in-progress';
  sha256: string | null;
  bytes: number | null;
  totalResults: number | null;
  countDefaultWindow?: number;
  recentCount?: number;
  queryScopedCount?: number;
  sampleCount: number;
  entryKeys: string[];
  sendJudge: 'ready' | 'pending';
  baweiVerdict: 'pass' | 'pending' | 'fail';
  trueReadback: 'done' | 'pending';
  delivered: false;
  chainClosed: false;
  pendingItems: string[];
}
export interface DoorsOverview {
  kind: 'meaning-engine-doors-overview';
  cmd: 'CMD20261225254';
  doors: DoorOverview[];
  totals: {
    doors: 208;
    reconInProgress: number;
    baweiPass: number;
    catalogRegistered: number;
    draft: number;
    sendJudgeReady: number;
    trueReadbackDone: number;
    delivered: 0;
    chainClosed: 0;
    sampleEntries: number;
    totalResultsSum: number;
  };
  accepted: false;
  price: null;
}
export interface DoorsOverviewInput {
  arxiv: TrueChainInput;
  crossref: { catalog: CrossrefCatalogCard; license?: unknown; readback: CrossrefTrueReadback; author?: CrossrefAuthorEvidence };
  europepmc: { catalog: EuropePmcCatalogCard; license?: unknown; readback: EuropePmcTrueReadback };
  worldbank: { catalog: WorldBankCatalogCard; license?: WorldBankLicenseDoc; readback: WorldBankTrueReadback; institution?: WorldBankInstitutionLicenseDoc };
  usgs: { catalog: UsgsCatalogCard; license?: UsgsLicenseDoc; readback: UsgsTrueReadback; reprobe?: UsgsReprobeDoc; supplement?: UsgsInstitutionLicenseSupplementDoc };
  secEdgar: { catalog: SecEdgarCatalogCard; license?: SecLicenseDoc; readback?: SecTrueReadback };
  treasury: { catalog: TreasuryCatalogCard; license?: TreasuryLicenseDoc; readback?: TreasuryTrueReadback };
  gbif: { catalog: GbifCatalogCard; license?: GbifLicenseDoc; readback?: GbifTrueReadback };
  pubchem: { catalog: PubchemCatalogCard; readback: unknown; license: unknown; depositor?: unknown };
  fema: { catalog: FemaCatalogCard; license?: unknown; readback?: unknown };
  eurostat: { catalog: EurostatCatalogCard; license?: unknown; readback?: unknown };
  clinicaltrials: { catalog: ClinicalTrialsCatalogCard; license?: unknown; readback?: unknown };
  openfda: { catalog: OpenFdaCatalogCard; license?: unknown; readback?: unknown };
  federalregister: { catalog: FederalRegisterCatalogCard; license?: unknown; readback?: unknown };
  loc: { catalog: LocCatalogCard; license?: unknown; readback?: unknown };
  nws: { catalog: NwsAlertsCatalogCard; license?: unknown; readback?: unknown };
  bls: { catalog: BlsLaborCatalogCard; license?: unknown; readback?: unknown };
  usaspending: { catalog: UsaspendingCatalogCard; license?: unknown; readback?: unknown };
  nasa: { catalog: NasaImagesCatalogCard; license?: unknown; readback?: unknown };
  noaa: { catalog: NoaaTidesCatalogCard; license?: unknown; readback?: unknown };
  cdc: { catalog: CdcMortalityCatalogCard; license?: unknown; readback?: unknown };
  epa: { catalog: EpaTriCatalogCard; license?: unknown; readback?: unknown };
  who: { catalog: WhoGhoCatalogCard; license?: unknown; readback?: unknown };
  carbon: { catalog: CarbonIntensityCatalogCard; license?: unknown; readback?: unknown };
  uniprot: { catalog: UniprotCatalogCard; license?: unknown; readback?: unknown };
  nhtsa: { catalog: NhtsaVpicCatalogCard; license?: unknown; readback?: unknown };
  openfoodfacts: { catalog: OpenFoodFactsCatalogCard; license?: unknown; readback?: unknown };
  cleveland: { catalog: ClevelandArtCatalogCard; license?: unknown; readback?: unknown };
  itunes: { catalog: ItunesSearchCatalogCard; license?: unknown; readback?: unknown };
  ukpolice: { catalog: UkPoliceCatalogCard; license?: unknown; readback?: unknown };
  wikidata: { catalog: WikidataCatalogCard; license?: unknown; readback?: unknown };
  github: { catalog: GithubReposCatalogCard; license?: unknown; readback?: unknown };
  govuk: { catalog: GovukBankHolidaysCatalogCard; license?: unknown; readback?: unknown };
  nvd: { catalog: NvdCveCatalogCard; license?: unknown; readback?: unknown };
  nominatim: { catalog: NominatimCatalogCard; license?: unknown; readback?: unknown };
  npm: { catalog: NpmCatalogCard; license?: unknown; readback?: unknown };
  ukparliament: { catalog: UkParliamentMembersCatalogCard; license?: unknown; readback?: unknown };
  tfl: { catalog: TflTubeCatalogCard; license?: unknown; readback?: unknown };
  eafloods: { catalog: EaFloodsCatalogCard; license?: unknown; readback?: unknown };
  fsa: { catalog: FsaRatingsCatalogCard; license?: unknown; readback?: unknown };
  openlibrary: { catalog: OpenLibraryCatalogCard; license?: unknown; readback?: unknown };
  ripestat: { catalog: RipestatCatalogCard; license?: unknown; readback?: unknown };
  coingecko: { catalog: CoingeckoPriceCatalogCard; license?: unknown; readback?: unknown };
  wikimedia: { catalog: WikimediaPageviewsCatalogCard; license?: unknown; readback?: unknown };
  metno: { catalog: MetnoLocationforecastCatalogCard; license?: unknown; readback?: unknown };
  mlb: { catalog: MlbTeamsCatalogCard; license?: unknown; readback?: unknown };
  awcmetar: { catalog: AwcMetarCatalogCard; license?: unknown; readback?: unknown };
  cratesio: { catalog: CratesIoCatalogCard; license?: unknown; readback?: unknown };
  inaturalist: { catalog: INaturalistCatalogCard; license?: unknown; readback?: unknown };
  chembl: { catalog: ChemblCatalogCard; license?: unknown; readback?: unknown };
  datacite: { catalog: DataCiteCatalogCard; license?: unknown; readback?: unknown };
  gleif: { catalog: GleifCatalogCard; license?: unknown; readback?: unknown };
  orcid: { catalog: OrcidCatalogCard; license?: unknown; readback?: unknown };
  internetarchive: { catalog: InternetArchiveCatalogCard; license?: unknown; readback?: unknown };
  doaj: { catalog: DoajArticlesCatalogCard; license?: unknown; readback?: unknown };
  ror: { catalog: RorOrganizationsCatalogCard; license?: unknown; readback?: unknown };
  hdx: { catalog: HdxDatasetsCatalogCard; license?: unknown; readback?: unknown };
  adviceslip: { catalog: AdviceSlipSearchCatalogCard; license?: unknown; readback?: unknown };
  agify: { catalog: AgifyNameAgeCatalogCard; license?: unknown; readback?: unknown };
  archlinux: { catalog: ArchLinuxCatalogCard; license?: unknown; readback?: unknown };
  artic: { catalog: ArticArtworksCatalogCard; license?: unknown; readback?: unknown };
  biorxiv: { catalog: BiorxivPreprintsCatalogCard; license?: unknown; readback?: unknown };
  bitbucket: { catalog: BitbucketRepositoriesCatalogCard; license?: unknown; readback?: unknown };
  brightsky: { catalog: BrightskySourcesCatalogCard; license?: unknown; readback?: unknown };
  canadaopendata: { catalog: CanadaOpenDataPackagesCatalogCard; license?: unknown; readback?: unknown };
  catalogueoflife: { catalog: CatalogueOfLifeDatasetsCatalogCard; license?: unknown; readback?: unknown };
  catfact: { catalog: CatFactBreedsCatalogCard; license?: unknown; readback?: unknown };
  celestrak: { catalog: CelestrakStationsCatalogCard; license?: unknown; readback?: unknown };
  cern: { catalog: CernOpendataCatalogCard; license?: unknown; readback?: unknown };
  cfpb: { catalog: CfpbComplaintsCatalogCard; license?: unknown; readback?: unknown };
  chesscom: { catalog: ChesscomLeaderboardsCatalogCard; license?: unknown; readback?: unknown };
  chucknorris: { catalog: ChucknorrisCategoriesCatalogCard; license?: unknown; readback?: unknown };
  cisa: { catalog: CisaKevCatalogCard; license?: unknown; readback?: unknown };
  citybikes: { catalog: CityBikesCatalogCard; license?: unknown; readback?: unknown };
  clinicaltables: { catalog: ClinicalTablesRxTermsCatalogCard; license?: unknown; readback?: unknown };
  cms: { catalog: CmsProviderDatasetsCatalogCard; license?: unknown; readback?: unknown };
  codeforces: { catalog: CodeforcesContestsCatalogCard; license?: unknown; readback?: unknown };
  coinbase: { catalog: CoinbaseCurrenciesCatalogCard; license?: unknown; readback?: unknown };
  coinpaprika: { catalog: CoinpaprikaCoinsCatalogCard; license?: unknown; readback?: unknown };
  dailymed: { catalog: DailyMedSplsCatalogCard; license?: unknown; readback?: unknown };
  datagouvfr: { catalog: DataGouvFrDatasetsCatalogCard; license?: unknown; readback?: unknown };
  datagovsg: { catalog: DatagovsgAirTemperatureCatalogCard; license?: unknown; readback?: unknown };
  datagovuk: { catalog: DatagovukCatalogCard; license?: unknown; readback?: unknown };
  datamuse: { catalog: DatamuseWordsCatalogCard; license?: unknown; readback?: unknown };
  dbnomics: { catalog: DbnomicsDatasetsCatalogCard; license?: unknown; readback?: unknown };
  dbpedia: { catalog: DbpediaCatalogCard; license?: unknown; readback?: unknown };
  deezer: { catalog: DeezerCatalogCard; license?: unknown; readback?: unknown };
  defillama: { catalog: DefillamaChainsCatalogCard; license?: unknown; readback?: unknown };
  devto: { catalog: DevToArticlesCatalogCard; license?: unknown; readback?: unknown };
  dictionaryapi: { catalog: DictionaryApiEntriesCatalogCard; license?: unknown; readback?: unknown };
  digimon: { catalog: DigimonCatalogCard; license?: unknown; readback?: unknown };
  disney: { catalog: DisneyCharactersCatalogCard; license?: unknown; readback?: unknown };
  dockerhub: { catalog: DockerHubRepositoriesCatalogCard; license?: unknown; readback?: unknown };
  dogapi: { catalog: DogapiBreedsCatalogCard; license?: unknown; readback?: unknown };
  ebiols: { catalog: EbiOlsOntologiesCatalogCard; license?: unknown; readback?: unknown };
  ecb: { catalog: EcbIcpHicpCatalogCard; license?: unknown; readback?: unknown };
  eccc: { catalog: EcccClimateStationsCatalogCard; license?: unknown; readback?: unknown };
  ecfr: { catalog: EcfrTitlesCatalogCard; license?: unknown; readback?: unknown };
  emojihub: { catalog: EmojihubCatalogCard; license?: unknown; readback?: unknown };
  endoflife: { catalog: EndoflifePythonCatalogCard; license?: unknown; readback?: unknown };
  ensembl: { catalog: EnsemblSpeciesCatalogCard; license?: unknown; readback?: unknown };
  eol: { catalog: EolCatalogCard; license?: unknown; readback?: unknown };
  eonet: { catalog: EonetCatalogCard; license?: unknown; readback?: unknown };
  exchangerate: { catalog: ExchangerateRatesCatalogCard; license?: unknown; readback?: unknown };
  exoplanet: { catalog: ExoplanetArchivePsCatalogCard; license?: unknown; readback?: unknown };
  fbi: { catalog: FbiWantedCatalogCard; license?: unknown; readback?: unknown };
  fdic: { catalog: FdicInstitutionsCatalogCard; license?: unknown; readback?: unknown };
  firstepss: { catalog: FirstEpssCatalogCard; license?: unknown; readback?: unknown };
  flathub: { catalog: FlathubPopularAppsCatalogCard; license?: unknown; readback?: unknown };
  frankfurter: { catalog: FrankfurterCurrenciesCatalogCard; license?: unknown; readback?: unknown };
  fruityvice: { catalog: FruityviceFruitsCatalogCard; license?: unknown; readback?: unknown };
  genderize: { catalog: GenderizeNameGenderCatalogCard; license?: unknown; readback?: unknown };
  geonet: { catalog: GeonetQuakesCatalogCard; license?: unknown; readback?: unknown };
  ghibli: { catalog: GhibliFilmsCatalogCard; license?: unknown; readback?: unknown };
  gitlab: { catalog: GitlabCatalogCard; license?: unknown; readback?: unknown };
  googledns: { catalog: GoogleDnsResolveCatalogCard; license?: unknown; readback?: unknown };
  gutendex: { catalog: GutendexCatalogCard; license?: unknown; readback?: unknown };
  gvp: { catalog: GvpCatalogCard; license?: unknown; readback?: unknown };
  hal: { catalog: HalCatalogCard; license?: unknown; readback?: unknown };
  hex: { catalog: HexCatalogCard; license?: unknown; readback?: unknown };
  hgnc: { catalog: HgncSymbolSearchCatalogCard; license?: unknown; readback?: unknown };
  hipolabs: { catalog: HipolabsUniversitiesCatalogCard; license?: unknown; readback?: unknown };
  hko: { catalog: HkoRainfallCatalogCard; license?: unknown; readback?: unknown };
  hn: { catalog: HnCatalogCard; license?: unknown; readback?: unknown };
  huggingface: { catalog: HuggingFaceCatalogCard; license?: unknown; readback?: unknown };
  ibge: { catalog: IbgeEstadosCatalogCard; license?: unknown; readback?: unknown };
  imf: { catalog: ImfIndicatorsCatalogCard; license?: unknown; readback?: unknown };
  inspire: { catalog: InspireLiteratureCatalogCard; license?: unknown; readback?: unknown };
  itis: { catalog: ItisCommonNameSearchCatalogCard; license?: unknown; readback?: unknown };
  jma: { catalog: JmaForecastCatalogCard; license?: unknown; readback?: unknown };
  jokeapi: { catalog: JokeapiCatalogCard; license?: unknown; readback?: unknown };
  jolpica: { catalog: JolpicaCatalogCard; license?: unknown; readback?: unknown };
  jplcad: { catalog: JplCadCatalogCard; license?: unknown; readback?: unknown };
  kegg: { catalog: KeggPathwayHsaCatalogCard; license?: unknown; readback?: unknown };
  kraken: { catalog: KrakenTickerCatalogCard; license?: unknown; readback?: unknown };
  languagetool: { catalog: LanguagetoolLanguagesCatalogCard; license?: unknown; readback?: unknown };
  launchlibrary: { catalog: LaunchLibraryCatalogCard; license?: unknown; readback?: unknown };
  lichess: { catalog: LichessLeaderboardCatalogCard; license?: unknown; readback?: unknown };
  mangadex: { catalog: MangaDexMangaCatalogCard; license?: unknown; readback?: unknown };
  maven: { catalog: MavenSearchCatalogCard; license?: unknown; readback?: unknown };
  mempool: { catalog: MempoolMiningPoolsCatalogCard; license?: unknown; readback?: unknown };
  mesh: { catalog: MeshDescriptorCatalogCard; license?: unknown; readback?: unknown };
  metdepartments: { catalog: MetDepartmentsCatalogCard; license?: unknown; readback?: unknown };
  metacpan: { catalog: MetacpanCatalogCard; license?: unknown; readback?: unknown };
  metmuseum: { catalog: MetmuseumCollectionSearchCatalogCard; license?: unknown; readback?: unknown };
  mozilla: { catalog: MozillaAddonsSearchCatalogCard; license?: unknown; readback?: unknown };
  musicbrainz: { catalog: MusicBrainzArtistsCatalogCard; license?: unknown; readback?: unknown };
  nager: { catalog: NagerHolidaysCatalogCard; license?: unknown; readback?: unknown };
  nationalize: { catalog: NationalizeNameCatalogCard; license?: unknown; readback?: unknown };
  nbp: { catalog: NbpRatesCatalogCard; license?: unknown; readback?: unknown };
  ncbi: { catalog: NcbiEinfoCatalogCard; license?: unknown; readback?: unknown };
  nhl: { catalog: NhlStandingsCatalogCard; license?: unknown; readback?: unknown };
  nobel: { catalog: NobelPrizesCatalogCard; license?: unknown; readback?: unknown };
  nodejs: { catalog: NodejsDistCatalogCard; license?: unknown; readback?: unknown };
  nsf: { catalog: NsfAwardsCatalogCard; license?: unknown; readback?: unknown };
  nuget: { catalog: NugetSearchCatalogCard; license?: unknown; readback?: unknown };
  nyc311: { catalog: Nyc311CatalogCard; license?: unknown; readback?: unknown };
  nyfed: { catalog: NyfedRefRatesCatalogCard; license?: unknown; readback?: unknown };
  obis: { catalog: ObisCatalogCard; license?: unknown; readback?: unknown };
  ons: { catalog: OnsCatalogCard; license?: unknown; readback?: unknown };
  openaire: { catalog: OpenaireCatalogCard; license?: unknown; readback?: unknown };
  openalex: { catalog: OpenalexWorksCatalogCard; license?: unknown; readback?: unknown };
  opendota: { catalog: OpendotaHeroesCatalogCard; license?: unknown; readback?: unknown };
  openligadb: { catalog: OpenligadbLeaguesCatalogCard; license?: unknown; readback?: unknown };
  openmeteo: { catalog: OpenMeteoGeocodingCatalogCard; license?: unknown; readback?: unknown };
  opensensemap: { catalog: OpensensemapBoxesCatalogCard; license?: unknown; readback?: unknown };
  opensky: { catalog: OpenskyStatesCatalogCard; license?: unknown; readback?: unknown };
  opentdb: { catalog: OpenTdbCountsCatalogCard; license?: unknown; readback?: unknown };
  opentopodata: { catalog: OpentopodataSrtm90mElevationCatalogCard; license?: unknown; readback?: unknown };
  optimade: { catalog: OptimadeStructuresCatalogCard; license?: unknown; readback?: unknown };
  osrm: { catalog: OsrmRouteDrivingCatalogCard; license?: unknown; readback?: unknown };
  packagist: { catalog: PackagistSearchCatalogCard; license?: unknown; readback?: unknown };
  paleobiodb: { catalog: PaleobiodbOccurrencesCatalogCard; license?: unknown; readback?: unknown };
  peeringdb: { catalog: PeeringdbNetworksCatalogCard; license?: unknown; readback?: unknown };
  picsum: { catalog: PicsumCatalogCard; license?: unknown; readback?: unknown };
  plos: { catalog: PlosCatalogCard; license?: unknown; readback?: unknown };
  poetrydb: { catalog: PoetryDbAuthorsCatalogCard; license?: unknown; readback?: unknown };
  pokeapi: { catalog: PokeapiPokemonCatalogCard; license?: unknown; readback?: unknown };
  postcodes: { catalog: PostcodesUkCatalogCard; license?: unknown; readback?: unknown };
  pubmed: { catalog: PubmedEsearchCatalogCard; license?: unknown; readback?: unknown };
  pypi: { catalog: PypiCatalogCard; license?: unknown; readback?: unknown };
  rcsb: { catalog: RcsbCatalogCard; license?: unknown; readback?: unknown };
  reactome: { catalog: ReactomeCatalogCard; license?: unknown; readback?: unknown };
  rickandmorty: { catalog: RickAndMortyCharactersCatalogCard; license?: unknown; readback?: unknown };
  rubygems: { catalog: RubyGemsCatalogCard; license?: unknown; readback?: unknown };
  sampleapis: { catalog: SampleapisCoffeeCatalogCard; license?: unknown; readback?: unknown };
  scryfall: { catalog: ScryfallCardsSearchCatalogCard; license?: unknown; readback?: unknown };
  socrata: { catalog: SocrataCatalogCard; license?: unknown; readback?: unknown };
  spaceflight: { catalog: SpaceflightArticlesCatalogCard; license?: unknown; readback?: unknown };
  ssb: { catalog: SsbCatalogCard; license?: unknown; readback?: unknown };
  sunrise: { catalog: SunriseSunsetCatalogCard; license?: unknown; readback?: unknown };
  swapi: { catalog: SwapiStarshipsCatalogCard; license?: unknown; readback?: unknown };
  swpc: { catalog: SwpcCatalogCard; license?: unknown; readback?: unknown };
  uncomtrade: { catalog: UnComtradePreviewCatalogCard; license?: unknown; readback?: unknown };
  unsdg: { catalog: UnSdgGoalsCatalogCard; license?: unknown; readback?: unknown };
  unhcr: { catalog: UnhcrPopulationCatalogCard; license?: unknown; readback?: unknown };
  usgswater: { catalog: UsgsWaterStreamflowCatalogCard; license?: unknown; readback?: unknown };
  vam: { catalog: VamCatalogCard; license?: unknown; readback?: unknown };
  wikipedia: { catalog: WikipediaSearchCatalogCard; license?: unknown; readback?: unknown };
  wordpress: { catalog: WordpressPluginsCatalogCard; license?: unknown; readback?: unknown };
  worms: { catalog: WormsAphiaRecordsCatalogCard; license?: unknown; readback?: unknown };
  ygoprodeck: { catalog: YgoprodeckCardsCatalogCard; license?: unknown; readback?: unknown };
  zenodo: { catalog: ZenodoRecordsCatalogCard; license?: unknown; readback?: unknown };
  zippopotam: { catalog: ZippopotamPostalCatalogCard; license?: unknown; readback?: unknown };
  thecocktaildb: { catalog: TheCocktailDbSearchCatalogCard; license?: unknown; readback?: unknown };
  themealdb: { catalog: TheMealDbSearchCatalogCard; license?: unknown; readback?: unknown };
  tvmaze: { catalog: TvmazeShowsCatalogCard; license?: unknown; readback?: unknown };
  ucsc: { catalog: UcscGenomesCatalogCard; license?: unknown; readback?: unknown };
}

const stageDone = (stages: { stage: string; state: string }[], name: string) =>
  stages.find((s) => s.stage === name)?.state === 'done' ? 'done' as const : 'pending' as const;
const pendingDims = (dims: { dim: string; state: string; missing: string | null }[]) =>
  dims.filter((d) => d.state === 'pending' && d.missing).map((d) => `八维·${d.dim}:${d.missing}`);
const UNSENT = 'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false';
const UNACCEPTED = '指挥官验收未销账:accepted=false price=null local-unpushed';

export function buildDoorsOverview(input: DoorsOverviewInput): DoorsOverview {
  // 首门 arXiv:真链总装内部逐段对账(sha/送判包/八维/真读),造假抛
  const chain = assembleArxivTrueChain(input.arxiv);
  const arxivDoor: DoorOverview = {
    source: 'arxiv', door: 'official-open-api',
    endpoint: 'https://export.arxiv.org/api/query',
    catalogState: 'registered', sha256: chain.catalogSha256,
    bytes: chain.sendJudgePack.catalog.bytes,
    totalResults: chain.sendJudgePack.catalog.totalResults,
    sampleCount: chain.sendJudgePack.catalog.sampleCount,
    entryKeys: chain.entryIds,
    sendJudge: 'ready', baweiVerdict: chain.bawei.verdict,
    trueReadback: stageDone(chain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: chain.pendingItems,
  };
  // 第二门 Crossref:真链总装+作者机构/许可补维判定(许可已核非商用,commercialAll=false)
  const cchain = assembleCrossrefTrueChain(input.crossref);
  const cbawei = judgeCrossrefBawei(input.crossref.catalog, input.crossref.readback, input.crossref.author, input.crossref.license);
  if (cbawei.catalogSha256 !== cchain.catalogSha256) throw new Error('doors-overview crossref bawei sha mismatch');
  const crossrefDoor: DoorOverview = {
    source: 'crossref', door: 'official-open-api', endpoint: cchain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: cchain.catalogSha256, bytes: cchain.sendJudgePack.catalog.bytes,
    totalResults: cchain.sendJudgePack.catalog.totalResults, sampleCount: cchain.sendJudgePack.catalog.sampleCount,
    entryKeys: cchain.entryDois,
    sendJudge: 'ready', baweiVerdict: cbawei.verdict, trueReadback: stageDone(cchain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [UNSENT, ...pendingDims(cbawei.dims),
      `真读回读 done:checked=${input.crossref.readback.checkedCount} titleMatch=${input.crossref.readback.titleMatchCount}/${input.crossref.readback.checkedCount}`,
      '许可已核非商用:Cambridge 条款 commercialAll=false,涉商用停报掌舵人', UNACCEPTED],
  };
  // 第三门 EuropePMC:真链总装(许可+真读补维);真读计数先逐项对账防造假
  const erb = input.europepmc.readback;
  if (!erb || typeof erb !== 'object' || Array.isArray(erb)
    || erb.checkedCount !== erb.entries?.length
    || erb.titleMatchCount !== erb.entries.filter((x) => x.titleMatch).length
    || erb.sendJudge !== 'pending' || erb.accepted !== false || erb.price !== null)
    throw new Error('doors-overview europepmc readback invalid');
  const echain = assembleEuropePmcTrueChain(input.europepmc);
  const europepmcDoor: DoorOverview = {
    source: 'europepmc', door: 'official-open-api', endpoint: echain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: echain.catalogSha256, bytes: echain.sendJudgePack.catalog.bytes,
    totalResults: echain.sendJudgePack.catalog.totalResults, sampleCount: echain.sendJudgePack.catalog.sampleCount,
    entryKeys: echain.entryIds,
    sendJudge: 'ready', baweiVerdict: echain.bawei.verdict, trueReadback: stageDone(echain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [UNSENT, ...pendingDims(echain.bawei.dims),
      `真读回读 done:checked=${input.europepmc.readback.checkedCount} titleMatch=${input.europepmc.readback.titleMatchCount}/${input.europepmc.readback.checkedCount}`,
      '许可已核非开放获取:commercialAll=false,涉商用停报掌舵人', UNACCEPTED],
  };
  // 第四门 WorldBank:真链总装+机构/许可补维判定(commercialAll=false 保留)
  const wchain = assembleWorldBankTrueChain(input.worldbank);
  const wbawei = judgeWorldBankBaweiUpdated(input.worldbank.catalog, input.worldbank.license, input.worldbank.readback, input.worldbank.institution);
  if (wbawei.catalogSha256 !== wchain.catalogSha256) throw new Error('doors-overview worldbank bawei sha mismatch');
  const worldbankDoor: DoorOverview = {
    source: 'worldbank', door: 'official-open-api', endpoint: wchain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: wchain.catalogSha256, bytes: wchain.sendJudgePack.catalog.bytes,
    totalResults: wchain.sendJudgePack.catalog.totalResults, sampleCount: wchain.sendJudgePack.catalog.sampleCount,
    entryKeys: wchain.entryIds,
    sendJudge: 'ready', baweiVerdict: wbawei.verdict, trueReadback: stageDone(wchain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [UNSENT, ...pendingDims(wbawei.dims),
      `真读回读 done:checked=${input.worldbank.readback.checkedCount} nameMatch=${input.worldbank.readback.nameMatchCount}/${input.worldbank.readback.checkedCount}`,
      '许可默认 CC-BY-4.0 逐数据集标签未逐项核:commercialAll=false,涉商用停报掌舵人', UNACCEPTED],
  };
  // 第五门 USGS:真链总装+机构/许可补维判定;count 默认窗非总数,totalResults=null
  const uchain = assembleUsgsTrueChain(input.usgs);
  const ubawei = judgeUsgsBaweiUpdated(input.usgs.catalog, input.usgs.license, input.usgs.readback, input.usgs.reprobe, input.usgs.supplement);
  if (ubawei.catalogSha256 !== uchain.catalogSha256) throw new Error('doors-overview usgs bawei sha mismatch');
  const usgsDoor: DoorOverview = {
    source: 'usgs-earthquake', door: 'official-open-api', endpoint: uchain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: uchain.catalogSha256, bytes: uchain.sendJudgePack.catalog.bytes,
    totalResults: null, countDefaultWindow: uchain.sendJudgePack.catalog.countDefaultWindow,
    sampleCount: uchain.sendJudgePack.catalog.sampleCount, entryKeys: uchain.entryIds,
    sendJudge: 'ready', baweiVerdict: ubawei.verdict, trueReadback: stageDone(uchain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [UNSENT, ...pendingDims(ubawei.dims),
      `countDefaultWindow=${uchain.sendJudgePack.catalog.countDefaultWindow} 为默认时间窗计数非全目录总数,totalResults=null 不垫数`,
      `真读回读 done:checked=${input.usgs.readback.checkedCount} placeMatch=${input.usgs.readback.placeMatchCount}/${input.usgs.readback.checkedCount}`,
      UNACCEPTED],
  };
  // 第六门 SEC EDGAR:真链总装,许可维 pending 不垫数;recentCount 非总数,totalResults=null
  const schain = assembleSecTrueChain(input.secEdgar);
  const secReadback = stageDone(schain.stages, '真读回读');
  const secDoor: DoorOverview = {
    source: 'sec-edgar', door: 'official-open-api', endpoint: schain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: schain.catalogSha256, bytes: schain.sendJudgePack.catalog.bytes,
    totalResults: null, recentCount: schain.sendJudgePack.catalog.recentCount,
    sampleCount: schain.sendJudgePack.catalog.sampleCount, entryKeys: schain.accessionNumbers,
    sendJudge: 'ready', baweiVerdict: schain.bawei.verdict, trueReadback: secReadback,
    delivered: false, chainClosed: false,
    pendingItems: [
      ...schain.pendingItems,
      `recentCount=${schain.sendJudgePack.catalog.recentCount} 为单 CIK recent 段条数非全 EDGAR 总数,totalResults=null 不垫数`,
      ...(secReadback === 'done'
        ? [`真读回读 done:checked=${input.secEdgar.readback?.checkedCount} issuerMatch=${input.secEdgar.readback?.issuerMatchCount}/${input.secEdgar.readback?.checkedCount}(许可商用再分发仍 pending)`]
        : ['真读回读未完成:trueReadback=pending']),
    ],
  };
  // 第七门 Treasury:真链总装,许可商用明示仅本源
  const tchain = assembleTreasuryTrueChain(input.treasury);
  const treasuryDoor: DoorOverview = {
    source: 'us-treasury-fiscaldata', door: 'official-open-api', endpoint: tchain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: tchain.catalogSha256, bytes: tchain.sendJudgePack.catalog.bytes,
    totalResults: tchain.sendJudgePack.catalog.totalResults,
    sampleCount: tchain.sendJudgePack.catalog.sampleCount, entryKeys: tchain.entryIds,
    sendJudge: 'ready', baweiVerdict: tchain.bawei.verdict,
    trueReadback: stageDone(tchain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [
      ...tchain.pendingItems,
      ...input.treasury.catalog.scoutedRejected.map((r) => `侦察拒探留痕:${r.source} http=${r.httpStatus} ${r.reason}`),
    ],
  };
  // 第八门 GBIF:真链总装,query 口径计数非全库总数,totalResults=null 单列 queryScopedCount
  const gchain = assembleGbifTrueChain(input.gbif);
  const gbifDoor: DoorOverview = {
    source: 'gbif-occurrence', door: 'official-open-api', endpoint: gchain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: gchain.catalogSha256, bytes: gchain.sendJudgePack.catalog.bytes,
    totalResults: null, queryScopedCount: gchain.sendJudgePack.catalog.totalResults,
    sampleCount: gchain.sendJudgePack.catalog.sampleCount, entryKeys: gchain.entryIds,
    sendJudge: 'ready', baweiVerdict: gchain.bawei.verdict,
    trueReadback: stageDone(gchain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [
      ...gchain.pendingItems,
      `queryScopedCount=${gchain.sendJudgePack.catalog.totalResults} 为 ${gchain.sendJudgePack.catalog.totalResultsScope},totalResults=null 不垫数`,
      `逐条许可不一:${gchain.sendJudgePack.entries.map((e) => e.license).join(' / ')},commercialAll=false(涉商用逐条过滤并停报掌舵人)`,
    ],
  };
  // 第九门 PubChem:真链总装(第十七批补import,原send-judge门不重复建),totalResults=null
  const pchain = assemblePubchemTrueChain(input.pubchem);
  const pubchemDoor: DoorOverview = {
    source: 'pubchem-compound', door: 'official-open-api', endpoint: pchain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: pchain.catalogSha256, bytes: pchain.sendJudgePack.catalog.bytes,
    totalResults: null,
    sampleCount: pchain.sendJudgePack.catalog.sampleCount, entryKeys: pchain.entryCids.map(String),
    sendJudge: 'ready', baweiVerdict: pchain.bawei.verdict, trueReadback: stageDone(pchain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...pchain.pendingItems,
      `totalResults=null:${pchain.sendJudgePack.catalog.totalResultsScope},不垫数`,
      `样本化合物:${pchain.sendJudgePack.entries.map((e) => `${e.cid} ${e.title} ${e.molecularFormula}`).join(' / ')}`,
      '许可已核受限:commercialAll=false,涉商用停报掌舵人'],
  };
  // 第十门 FEMA / 第十一门 Eurostat / 第十二门 ClinicalTrials / 第十三门 openFDA:真链总装
  const fchain = assembleFemaTrueChain(input.fema);
  const femaDoor: DoorOverview = {
    source: 'fema-disaster-declarations', door: 'official-open-api', endpoint: fchain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: fchain.catalogSha256, bytes: fchain.sendJudgePack.catalog.bytes,
    totalResults: null, sampleCount: fchain.sendJudgePack.catalog.sampleCount, entryKeys: fchain.entryIds,
    sendJudge: 'ready', baweiVerdict: fchain.bawei.verdict, trueReadback: stageDone(fchain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...fchain.pendingItems,
      `声明串:${fchain.sendJudgePack.catalog.declarationStrings.join(' / ')};metadata.count 不可靠 totalResults=null 不垫数`],
  };
  const echain2 = assembleEurostatTrueChain(input.eurostat);
  const eurostatDoor: DoorOverview = {
    source: 'eurostat-demo-pjan', door: 'official-open-api', endpoint: echain2.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: echain2.catalogSha256, bytes: echain2.sendJudgePack.catalog.bytes,
    totalResults: null, sampleCount: echain2.sendJudgePack.catalog.sampleCount, entryKeys: echain2.entryGeos,
    sendJudge: 'ready', baweiVerdict: echain2.bawei.verdict, trueReadback: stageDone(echain2.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...echain2.pendingItems,
      `totalResults=null:${echain2.sendJudgePack.catalog.totalResultsScope},不垫数`],
  };
  const ctchain = assembleClinicalTrialsTrueChain(input.clinicaltrials);
  const clinicalDoor: DoorOverview = {
    source: 'clinicaltrials-gov-studies', door: 'official-open-api', endpoint: ctchain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: ctchain.catalogSha256, bytes: ctchain.sendJudgePack.catalog.bytes,
    totalResults: ctchain.sendJudgePack.catalog.totalResults, sampleCount: ctchain.sendJudgePack.catalog.sampleCount,
    entryKeys: ctchain.entryNctIds,
    sendJudge: 'ready', baweiVerdict: ctchain.bawei.verdict, trueReadback: stageDone(ctchain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: ctchain.pendingItems,
  };
  const ofchain = assembleOpenFdaTrueChain(input.openfda);
  const openfdaDoor: DoorOverview = {
    source: 'openfda-drug-enforcement', door: 'official-open-api', endpoint: ofchain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: ofchain.catalogSha256, bytes: ofchain.sendJudgePack.catalog.bytes,
    totalResults: ofchain.sendJudgePack.catalog.totalResults, sampleCount: ofchain.sendJudgePack.catalog.sampleCount,
    entryKeys: ofchain.recallNumbers,
    sendJudge: 'ready', baweiVerdict: ofchain.bawei.verdict, trueReadback: stageDone(ofchain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: ofchain.pendingItems,
  };
  // 第十四门 FederalRegister / 第十五门 LOC:真链总装(第十七批补import,原send-judge门不重复建)
  const frchain = assembleFederalRegisterTrueChain(input.federalregister);
  const federalDoor: DoorOverview = {
    source: 'federal-register-documents', door: 'official-open-api', endpoint: frchain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: frchain.catalogSha256, bytes: frchain.sendJudgePack.catalog.bytes,
    totalResults: null, sampleCount: frchain.sendJudgePack.catalog.sampleCount, entryKeys: frchain.documentNumbers,
    sendJudge: 'ready', baweiVerdict: frchain.bawei.verdict, trueReadback: stageDone(frchain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...frchain.pendingItems,
      'count=10000 疑似检索窗口上限非全库总数,totalResults=null 不垫数',
      '许可已核:1 CFR 2.6 无限制再版 commercialAll=true 仅本源,官方标志不使用'],
  };
  const lchain = assembleLocTrueChain(input.loc);
  const locDoor: DoorOverview = {
    source: 'loc-search', door: 'official-open-api', endpoint: lchain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: lchain.catalogSha256, bytes: lchain.sendJudgePack.catalog.bytes,
    totalResults: null, queryScopedCount: lchain.sendJudgePack.catalog.totalResults,
    sampleCount: lchain.sendJudgePack.catalog.sampleCount, entryKeys: lchain.entryIds,
    sendJudge: 'ready', baweiVerdict: lchain.bawei.verdict, trueReadback: stageDone(lchain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...lchain.pendingItems,
      `queryScopedCount=${lchain.sendJudgePack.catalog.totalResults} 为 ${lchain.sendJudgePack.catalog.totalResultsScope},totalResults=null 不垫数`,
      '许可已核受限:commercialAll=false,涉商用停报掌舵人'],
  };
  // 第十六门 NWS:真链总装(已由草案升级登记),features 命中非总数
  const nwchain = assembleNwsTrueChain(input.nws);
  const nwsDoor: DoorOverview = {
    source: 'nws-alerts', door: 'official-open-api', endpoint: nwchain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: nwchain.catalogSha256, bytes: nwchain.sendJudgePack.catalog.bytes,
    totalResults: null, queryScopedCount: nwchain.sendJudgePack.catalog.totalResults,
    sampleCount: nwchain.sendJudgePack.catalog.sampleCount, entryKeys: nwchain.alertIds,
    sendJudge: 'ready', baweiVerdict: nwchain.bawei.verdict, trueReadback: stageDone(nwchain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...nwchain.pendingItems,
      `queryScopedCount=${nwchain.sendJudgePack.catalog.totalResults} 为 status=actual&severity=Extreme features 命中,totalResults=null 不垫数`],
  };
  // 第十七门 BLS:真链总装(第十七批补import,原send-judge门不重复建),窗口数据点非全部序列
  const bchain = assembleBlsTrueChain(input.bls);
  const blsDoor: DoorOverview = {
    source: 'bls-labor', door: 'official-open-api', endpoint: bchain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: bchain.catalogSha256, bytes: bchain.sendJudgePack.catalog.bytes,
    totalResults: null, queryScopedCount: bchain.sendJudgePack.catalog.totalResults,
    sampleCount: bchain.sendJudgePack.catalog.sampleCount, entryKeys: bchain.entryKeys,
    sendJudge: 'ready', baweiVerdict: bchain.bawei.verdict, trueReadback: stageDone(bchain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...bchain.pendingItems,
      `queryScopedCount=${bchain.sendJudgePack.catalog.totalResults} 为 ${bchain.sendJudgePack.catalog.totalResultsScope},totalResults=null 不垫数`,
      '许可已核:public domain commercialAll=true 仅本源'],
  };
  // 第十八门 USAspending:真链总装(真读+机构补维),许可维 pending 7pass/1pending 不垫数
  const uschain = assembleUsaspendingTrueChain(input.usaspending);
  const usaspendingDoor: DoorOverview = {
    source: 'usaspending', door: 'official-open-api', endpoint: uschain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: uschain.catalogSha256, bytes: uschain.sendJudgePack.catalog.bytes,
    totalResults: null, sampleCount: uschain.sendJudgePack.catalog.sampleCount, entryKeys: uschain.entryKeys,
    sendJudge: 'ready', baweiVerdict: uschain.bawei.verdict, trueReadback: stageDone(uschain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...uschain.pendingItems,
      `totalResults=null:${uschain.sendJudgePack.catalog.totalResultsScope},不垫数`],
  };
  // 第十九门 NASA:真链总装(许可+真读补维),查询命中非全库馆藏
  const nachain = assembleNasaTrueChain(input.nasa);
  const nasaDoor: DoorOverview = {
    source: 'nasa-images', door: 'official-open-api', endpoint: nachain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: nachain.catalogSha256, bytes: nachain.sendJudgePack.catalog.bytes,
    totalResults: null, queryScopedCount: nachain.sendJudgePack.catalog.totalResults,
    sampleCount: nachain.sendJudgePack.catalog.sampleCount, entryKeys: nachain.entryKeys,
    sendJudge: 'ready', baweiVerdict: nachain.bawei.verdict, trueReadback: stageDone(nachain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...nachain.pendingItems,
      `queryScopedCount=${nachain.sendJudgePack.catalog.totalResults} 为 ${nachain.sendJudgePack.catalog.totalResultsScope},totalResults=null 不垫数`],
  };
  // 第二十门 NOAA:真链总装,302 为 type=waterlevels 类型口径单列
  const nochain = assembleNoaaTrueChain(input.noaa);
  const noaaDoor: DoorOverview = {
    source: 'noaa-tides', door: 'official-open-api', endpoint: nochain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: nochain.catalogSha256, bytes: nochain.sendJudgePack.catalog.bytes,
    totalResults: null, queryScopedCount: nochain.sendJudgePack.catalog.totalResults,
    sampleCount: nochain.sendJudgePack.catalog.sampleCount, entryKeys: nochain.entryKeys,
    sendJudge: 'ready', baweiVerdict: nochain.bawei.verdict, trueReadback: stageDone(nochain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...nochain.pendingItems,
      `queryScopedCount=${nochain.sendJudgePack.catalog.totalResults} 为 ${nochain.sendJudgePack.catalog.totalResultsScope},totalResults=null 不垫数`],
  };
  // 第二十一门 CDC:真链总装(第十七批补import,原send-judge门不重复建),10868 数据集全集(末年2017陈旧明标)
  const cdchain = assembleCdcTrueChain(input.cdc);
  const cdcDoor: DoorOverview = {
    source: 'cdc-nchs-mortality', door: 'official-open-api', endpoint: cdchain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: cdchain.catalogSha256, bytes: cdchain.sendJudgePack.catalog.bytes,
    totalResults: cdchain.sendJudgePack.catalog.totalResults,
    sampleCount: cdchain.sendJudgePack.catalog.sampleCount, entryKeys: cdchain.entryKeys,
    sendJudge: 'ready', baweiVerdict: cdchain.bawei.verdict, trueReadback: stageDone(cdchain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...cdchain.pendingItems,
      `totalResults=${cdchain.sendJudgePack.catalog.totalResults} 为 ${cdchain.sendJudgePack.catalog.totalResultsScope};数据集末年2017陈旧不冒充最新`,
      '许可已核 USGOV_WORKS:commercialAll=false 须署名,涉商用停报掌舵人'],
  };
  // 第二十二门 EPA:真链总装(机构+许可+真读补维 8/8 pass),数组不回总数
  const epchain = assembleEpaTrueChain(input.epa);
  const epaDoor: DoorOverview = {
    source: 'epa-tri', door: 'official-open-api', endpoint: epchain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: epchain.catalogSha256, bytes: epchain.sendJudgePack.catalog.bytes,
    totalResults: null, sampleCount: epchain.sendJudgePack.catalog.sampleCount, entryKeys: epchain.entryKeys,
    sendJudge: 'ready', baweiVerdict: epchain.bawei.verdict, trueReadback: stageDone(epchain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...epchain.pendingItems,
      `totalResults=null:${epchain.sendJudgePack.catalog.totalResultsScope},不垫数`],
  };
  // 第二十三门 WHO GHO:真链总装 8/8 pass,3099 为英文指标口径单列不计总数和
  const whochain = assembleWhoGhoTrueChain(input.who);
  const whoDoor: DoorOverview = {
    source: 'who-gho', door: 'official-open-api', endpoint: whochain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: whochain.catalogSha256, bytes: whochain.sendJudgePack.catalog.bytes,
    totalResults: null, queryScopedCount: whochain.sendJudgePack.catalog.totalResults,
    sampleCount: whochain.sendJudgePack.catalog.sampleCount, entryKeys: whochain.entryKeys,
    sendJudge: 'ready', baweiVerdict: whochain.bawei.verdict, trueReadback: stageDone(whochain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...whochain.pendingItems,
      `queryScopedCount=${whochain.sendJudgePack.catalog.totalResults} 为 ${whochain.sendJudgePack.catalog.totalResultsScope},totalResults=null 不垫数`],
  };
  // 第二十四门 GB Carbon Intensity:真链总装 8/8 pass,响应不回总数
  const cachain = assembleCarbonIntensityTrueChain(input.carbon);
  const carbonDoor: DoorOverview = {
    source: 'carbon-intensity-gb', door: 'official-open-api', endpoint: cachain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: cachain.catalogSha256, bytes: cachain.sendJudgePack.catalog.bytes,
    totalResults: null, sampleCount: cachain.sendJudgePack.catalog.sampleCount, entryKeys: cachain.entryKeys,
    sendJudge: 'ready', baweiVerdict: cachain.bawei.verdict, trueReadback: stageDone(cachain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...cachain.pendingItems,
      `totalResults=null:${cachain.sendJudgePack.catalog.totalResultsScope},不垫数`],
  };
  // 第二十五门 UniProt:真链总装 8/8 pass,20429 为 reviewed 人类口径单列不计总数和
  const upchain = assembleUniprotTrueChain(input.uniprot);
  const uniprotDoor: DoorOverview = {
    source: 'uniprot', door: 'official-open-api', endpoint: upchain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: upchain.catalogSha256, bytes: upchain.sendJudgePack.catalog.bytes,
    totalResults: null, queryScopedCount: upchain.sendJudgePack.catalog.totalResults,
    sampleCount: upchain.sendJudgePack.catalog.sampleCount, entryKeys: upchain.entryKeys,
    sendJudge: 'ready', baweiVerdict: upchain.bawei.verdict, trueReadback: stageDone(upchain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...upchain.pendingItems,
      `queryScopedCount=${upchain.sendJudgePack.catalog.totalResults} 为 ${upchain.sendJudgePack.catalog.totalResultsScope},totalResults=null 不垫数`],
  };
  // 第二十六门 NHTSA vPIC:真链总装,许可维 pending 7pass/1pending 不垫数,195 乘用车品牌口径单列
  const nhchain = assembleNhtsaVpicTrueChain(input.nhtsa);
  const nhtsaDoor: DoorOverview = {
    source: 'nhtsa-vpic', door: 'official-open-api', endpoint: nhchain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: nhchain.catalogSha256, bytes: nhchain.sendJudgePack.catalog.bytes,
    totalResults: null, queryScopedCount: nhchain.sendJudgePack.catalog.totalResults,
    sampleCount: nhchain.sendJudgePack.catalog.sampleCount, entryKeys: nhchain.entryKeys.map(String),
    sendJudge: 'ready', baweiVerdict: nhchain.bawei.verdict, trueReadback: stageDone(nhchain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...nhchain.pendingItems,
      `queryScopedCount=${nhchain.sendJudgePack.catalog.totalResults} 为 ${nhchain.sendJudgePack.catalog.totalResultsScope},totalResults=null 不垫数`],
  };
  // 第二十七门 Open Food Facts:真链总装 8/8 pass,34894 为 chocolates 品类口径单列不计总数和
  const offchain = assembleOpenFoodFactsTrueChain(input.openfoodfacts);
  const openFoodDoor: DoorOverview = {
    source: 'open-food-facts', door: 'official-open-api', endpoint: offchain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: offchain.catalogSha256, bytes: offchain.sendJudgePack.catalog.bytes,
    totalResults: null, queryScopedCount: offchain.sendJudgePack.catalog.totalResults,
    sampleCount: offchain.sendJudgePack.catalog.sampleCount, entryKeys: offchain.entryKeys,
    sendJudge: 'ready', baweiVerdict: offchain.bawei.verdict, trueReadback: stageDone(offchain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...offchain.pendingItems,
      `queryScopedCount=${offchain.sendJudgePack.catalog.totalResults} 为 ${offchain.sendJudgePack.catalog.totalResultsScope},totalResults=null 不垫数`],
  };
  // 第二十八门 Cleveland Museum of Art:真链总装 8/8 pass,41906 为 has_image=1 查询口径单列不计总数和
  const cmchain = assembleClevelandArtTrueChain(input.cleveland);
  const clevelandDoor: DoorOverview = {
    source: 'cleveland-museum-of-art', door: 'official-open-api', endpoint: cmchain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: cmchain.catalogSha256, bytes: cmchain.sendJudgePack.catalog.bytes,
    totalResults: null, queryScopedCount: cmchain.sendJudgePack.catalog.totalResults,
    sampleCount: cmchain.sendJudgePack.catalog.sampleCount, entryKeys: cmchain.entryKeys,
    sendJudge: 'ready', baweiVerdict: cmchain.bawei.verdict, trueReadback: stageDone(cmchain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...cmchain.pendingItems,
      `queryScopedCount=${cmchain.sendJudgePack.catalog.totalResults} 为 ${cmchain.sendJudgePack.catalog.totalResultsScope},totalResults=null 不垫数`],
  };
  // 第二十九门 iTunes:真链总装 8/8 pass,limit截断不回总数 totalResults=null
  const itchain = assembleItunesSearchTrueChain(input.itunes);
  const itunesDoor: DoorOverview = {
    source: 'apple-itunes-search', door: 'official-open-api', endpoint: itchain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: itchain.catalogSha256, bytes: itchain.sendJudgePack.catalog.bytes,
    totalResults: null, sampleCount: itchain.sendJudgePack.catalog.sampleCount, entryKeys: itchain.entryKeys.map(String),
    sendJudge: 'ready', baweiVerdict: itchain.bawei.verdict, trueReadback: stageDone(itchain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...itchain.pendingItems,
      `totalResults=null:${itchain.sendJudgePack.catalog.totalResultsScope},不垫数`],
  };
  // 第三十门 UK Police:真链总装 8/8 pass,44 为 forces 清单口径单列不计总数和
  const ukchain = assembleUkPoliceTrueChain(input.ukpolice);
  const ukDoor: DoorOverview = {
    source: 'uk-police', door: 'official-open-api', endpoint: ukchain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: ukchain.catalogSha256, bytes: ukchain.sendJudgePack.catalog.bytes,
    totalResults: null, queryScopedCount: ukchain.sendJudgePack.catalog.totalResults,
    sampleCount: ukchain.sendJudgePack.catalog.sampleCount, entryKeys: ukchain.entryKeys,
    sendJudge: 'ready', baweiVerdict: ukchain.bawei.verdict, trueReadback: stageDone(ukchain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...ukchain.pendingItems,
      `queryScopedCount=${ukchain.sendJudgePack.catalog.totalResults} 为 ${ukchain.sendJudgePack.catalog.totalResultsScope},totalResults=null 不垫数`],
  };
  // 第三十一门 Wikidata:真链总装 8/8 pass,limit截断不回总数 totalResults=null
  const wdchain = assembleWikidataTrueChain(input.wikidata);
  const wikidataDoor: DoorOverview = {
    source: 'wikidata', door: 'official-open-api', endpoint: wdchain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: wdchain.catalogSha256, bytes: wdchain.sendJudgePack.catalog.bytes,
    totalResults: null, sampleCount: wdchain.sendJudgePack.catalog.sampleCount, entryKeys: wdchain.entryKeys,
    sendJudge: 'ready', baweiVerdict: wdchain.bawei.verdict, trueReadback: stageDone(wdchain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...wdchain.pendingItems,
      `totalResults=null:${wdchain.sendJudgePack.catalog.totalResultsScope},不垫数`],
  };
  // 第三十二门 GitHub Repos:真链总装 8/8 pass,92 为查询口径单列不计总数和
  const ghchain = assembleGithubReposTrueChain(input.github);
  const githubDoor: DoorOverview = {
    source: 'github-repos', door: 'official-open-api', endpoint: ghchain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: ghchain.catalogSha256, bytes: ghchain.sendJudgePack.catalog.bytes,
    totalResults: null, queryScopedCount: ghchain.sendJudgePack.catalog.totalResults,
    sampleCount: ghchain.sendJudgePack.catalog.sampleCount, entryKeys: ghchain.entryKeys.map(String),
    sendJudge: 'ready', baweiVerdict: ghchain.bawei.verdict, trueReadback: stageDone(ghchain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...ghchain.pendingItems,
      `queryScopedCount=${ghchain.sendJudgePack.catalog.totalResults} 为 ${ghchain.sendJudgePack.catalog.totalResultsScope},totalResults=null 不垫数`],
  };
  // 第三十三门 GOV.UK 假日:真链总装 8/8 pass,253 为三区事件合计口径单列不计总数和
  const guchain = assembleGovukBankHolidaysTrueChain(input.govuk);
  const govukDoor: DoorOverview = {
    source: 'govuk-bank-holidays', door: 'official-open-api', endpoint: guchain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: guchain.catalogSha256, bytes: guchain.sendJudgePack.catalog.bytes,
    totalResults: null, queryScopedCount: guchain.sendJudgePack.catalog.totalResults,
    sampleCount: guchain.sendJudgePack.catalog.sampleCount, entryKeys: guchain.entryKeys,
    sendJudge: 'ready', baweiVerdict: guchain.bawei.verdict, trueReadback: stageDone(guchain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...guchain.pendingItems,
      `queryScopedCount=${guchain.sendJudgePack.catalog.totalResults} 为 ${guchain.sendJudgePack.catalog.totalResultsScope},totalResults=null 不垫数`],
  };
  // 第三十四门 NVD CVE:真链总装 8/8 pass,734 为 keywordSearch=openssl 查询口径单列不计总数和
  const nvchain = assembleNvdCveTrueChain(input.nvd);
  const nvdDoor: DoorOverview = {
    source: 'nvd-cve', door: 'official-open-api', endpoint: nvchain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: nvchain.catalogSha256, bytes: nvchain.sendJudgePack.catalog.bytes,
    totalResults: null, queryScopedCount: nvchain.sendJudgePack.catalog.totalResults,
    sampleCount: nvchain.sendJudgePack.catalog.sampleCount, entryKeys: nvchain.entryKeys,
    sendJudge: 'ready', baweiVerdict: nvchain.bawei.verdict, trueReadback: stageDone(nvchain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...nvchain.pendingItems,
      `queryScopedCount=${nvchain.sendJudgePack.catalog.totalResults} 为 ${nvchain.sendJudgePack.catalog.totalResultsScope},totalResults=null 不垫数`],
  };
  // 第三十五门 Nominatim:真链总装 8/8 pass,limit截断不回总数 totalResults=null
  const nomchain = assembleNominatimTrueChain(input.nominatim);
  const nominatimDoor: DoorOverview = {
    source: 'nominatim', door: 'official-open-api', endpoint: nomchain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: nomchain.catalogSha256, bytes: nomchain.sendJudgePack.catalog.bytes,
    totalResults: null, sampleCount: nomchain.sendJudgePack.catalog.sampleCount, entryKeys: nomchain.entryKeys,
    sendJudge: 'ready', baweiVerdict: nomchain.bawei.verdict, trueReadback: stageDone(nomchain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...nomchain.pendingItems,
      `totalResults=null:${nomchain.sendJudgePack.catalog.totalResultsScope},不垫数`],
  };
  // 第三十六门 npm Registry:真链总装 8/8 pass,580852 为 text=react 查询口径单列不计总数和
  const npmchain = assembleNpmTrueChain(input.npm);
  const npmDoor: DoorOverview = {
    source: 'npm-registry', door: 'official-open-api', endpoint: npmchain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: npmchain.catalogSha256, bytes: npmchain.sendJudgePack.catalog.bytes,
    totalResults: null, queryScopedCount: npmchain.sendJudgePack.catalog.totalResults,
    sampleCount: npmchain.sendJudgePack.catalog.sampleCount, entryKeys: npmchain.entryKeys,
    sendJudge: 'ready', baweiVerdict: npmchain.bawei.verdict, trueReadback: stageDone(npmchain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...npmchain.pendingItems,
      `queryScopedCount=${npmchain.sendJudgePack.catalog.totalResults} 为 ${npmchain.sendJudgePack.catalog.totalResultsScope},totalResults=null 不垫数`],
  };
  // 第三十七门 UK Parliament Members:真链总装 8/8 pass,53 为 Name=Smith 查询口径单列不计总数和
  const ukpchain = assembleUkParliamentMembersTrueChain(input.ukparliament);
  const ukparliamentDoor: DoorOverview = {
    source: 'uk-parliament-members', door: 'official-open-api', endpoint: ukpchain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: ukpchain.catalogSha256, bytes: ukpchain.sendJudgePack.catalog.bytes,
    totalResults: null, queryScopedCount: ukpchain.sendJudgePack.catalog.totalResults,
    sampleCount: ukpchain.sendJudgePack.catalog.sampleCount, entryKeys: ukpchain.entryKeys.map(String),
    sendJudge: 'ready', baweiVerdict: ukpchain.bawei.verdict, trueReadback: stageDone(ukpchain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...ukpchain.pendingItems,
      `queryScopedCount=${ukpchain.sendJudgePack.catalog.totalResults} 为 ${ukpchain.sendJudgePack.catalog.totalResultsScope},totalResults=null 不垫数`],
  };
  // 第三十八门 TfL 伦敦地铁:真链总装 8/8 pass,11 为 tube 模式线路清单口径单列不计总数和
  const tflchain = assembleTflTubeTrueChain(input.tfl);
  const tflDoor: DoorOverview = {
    source: 'tfl-tube-status', door: 'official-open-api', endpoint: tflchain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: tflchain.catalogSha256, bytes: tflchain.sendJudgePack.catalog.bytes,
    totalResults: null, queryScopedCount: tflchain.sendJudgePack.catalog.totalResults,
    sampleCount: tflchain.sendJudgePack.catalog.sampleCount, entryKeys: tflchain.entryKeys,
    sendJudge: 'ready', baweiVerdict: tflchain.bawei.verdict, trueReadback: stageDone(tflchain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...tflchain.pendingItems,
      `queryScopedCount=${tflchain.sendJudgePack.catalog.totalResults} 为 ${tflchain.sendJudgePack.catalog.totalResultsScope},totalResults=null 不垫数`],
  };
  // 第三十九门 EA 洪水预警:真链总装 8/8 pass,_limit=3 截断不回总数 totalResults=null
  const eachain = assembleEaFloodsTrueChain(input.eafloods);
  const eafloodsDoor: DoorOverview = {
    source: 'ea-floods', door: 'official-open-api', endpoint: eachain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: eachain.catalogSha256, bytes: eachain.sendJudgePack.catalog.bytes,
    totalResults: null, sampleCount: eachain.sendJudgePack.catalog.sampleCount, entryKeys: eachain.entryKeys,
    sendJudge: 'ready', baweiVerdict: eachain.bawei.verdict, trueReadback: stageDone(eachain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...eachain.pendingItems,
      `totalResults=null:${eachain.sendJudgePack.catalog.totalResultsScope},不垫数`],
  };
  // 第四十门 FSA 食品卫生评级:真链总装 8/8 pass,140511 为 businessTypeId=1 查询口径单列不计总数和
  const fsachain = assembleFsaRatingsTrueChain(input.fsa);
  const fsaDoor: DoorOverview = {
    source: 'fsa-ratings', door: 'official-open-api', endpoint: fsachain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: fsachain.catalogSha256, bytes: fsachain.sendJudgePack.catalog.bytes,
    totalResults: null, queryScopedCount: fsachain.sendJudgePack.catalog.totalResults,
    sampleCount: fsachain.sendJudgePack.catalog.sampleCount, entryKeys: fsachain.entryKeys.map(String),
    sendJudge: 'ready', baweiVerdict: fsachain.bawei.verdict, trueReadback: stageDone(fsachain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...fsachain.pendingItems,
      `queryScopedCount=${fsachain.sendJudgePack.catalog.totalResults} 为 ${fsachain.sendJudgePack.catalog.totalResultsScope},totalResults=null 不垫数`],
  };
  // 第四十一门 Open Library:真链总装 8/8 pass,1135 为 q=the lord of the rings 查询口径单列不计总数和
  const olchain = assembleOpenLibraryTrueChain(input.openlibrary);
  const openlibraryDoor: DoorOverview = {
    source: 'openlibrary', door: 'official-open-api', endpoint: olchain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: olchain.catalogSha256, bytes: olchain.sendJudgePack.catalog.bytes,
    totalResults: null, queryScopedCount: olchain.sendJudgePack.catalog.totalResults,
    sampleCount: olchain.sendJudgePack.catalog.sampleCount, entryKeys: olchain.entryKeys,
    sendJudge: 'ready', baweiVerdict: olchain.bawei.verdict, trueReadback: stageDone(olchain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...olchain.pendingItems,
      `queryScopedCount=${olchain.sendJudgePack.catalog.totalResults} 为 ${olchain.sendJudgePack.catalog.totalResultsScope},totalResults=null 不垫数`],
  };
  // 第四十二门 RIPEstat 公告前缀:真链总装 8/8 pass,8 为 resource=AS3333 查询口径单列不计总数和
  const ripechain = assembleRipestatTrueChain(input.ripestat);
  const ripestatDoor: DoorOverview = {
    source: 'ripestat-announced-prefixes', door: 'official-open-api', endpoint: ripechain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: ripechain.catalogSha256, bytes: ripechain.sendJudgePack.catalog.bytes,
    totalResults: null, queryScopedCount: ripechain.sendJudgePack.catalog.totalResults,
    sampleCount: ripechain.sendJudgePack.catalog.sampleCount, entryKeys: ripechain.entryKeys,
    sendJudge: 'ready', baweiVerdict: ripechain.bawei.verdict, trueReadback: stageDone(ripechain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...ripechain.pendingItems,
      `queryScopedCount=${ripechain.sendJudgePack.catalog.totalResults} 为 ${ripechain.sendJudgePack.catalog.totalResultsScope},totalResults=null 不垫数`],
  };
  // 第四十三门 CoinGecko 价格:真链总装 8/8 pass,响应不回总数 totalResults=null
  const cgchain = assembleCoingeckoPriceTrueChain(input.coingecko);
  const coingeckoDoor: DoorOverview = {
    source: 'coingecko-price', door: 'official-open-api', endpoint: cgchain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: cgchain.catalogSha256, bytes: cgchain.sendJudgePack.catalog.bytes,
    totalResults: null, sampleCount: cgchain.sendJudgePack.catalog.sampleCount, entryKeys: cgchain.entryKeys,
    sendJudge: 'ready', baweiVerdict: cgchain.bawei.verdict, trueReadback: stageDone(cgchain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...cgchain.pendingItems,
      `totalResults=null:${cgchain.sendJudgePack.catalog.totalResultsScope},不垫数`],
  };
  // 第四十四门 Wikimedia Pageviews:真链总装 8/8 pass,1000 为 en.wikipedia 单日 top 清单口径单列不计总数和
  const wmchain = assembleWikimediaPageviewsTrueChain(input.wikimedia);
  const wikimediaDoor: DoorOverview = {
    source: 'wikimedia-pageviews', door: 'official-open-api', endpoint: wmchain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: wmchain.catalogSha256, bytes: wmchain.sendJudgePack.catalog.bytes,
    totalResults: null, queryScopedCount: wmchain.sendJudgePack.catalog.totalResults,
    sampleCount: wmchain.sendJudgePack.catalog.sampleCount, entryKeys: wmchain.entryKeys,
    sendJudge: 'ready', baweiVerdict: wmchain.bawei.verdict, trueReadback: stageDone(wmchain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...wmchain.pendingItems,
      `queryScopedCount=${wmchain.sendJudgePack.catalog.totalResults} 为 ${wmchain.sendJudgePack.catalog.totalResultsScope},totalResults=null 不垫数`],
  };
  // 第四十五门 MET Norway Locationforecast:真链总装 8/8 pass,84 为 Oslo 单点 timeseries 口径单列不计总数和
  const metnochain = assembleMetnoLocationforecastTrueChain(input.metno);
  const metnoDoor: DoorOverview = {
    source: 'metno-locationforecast', door: 'official-open-api', endpoint: metnochain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: metnochain.catalogSha256, bytes: metnochain.sendJudgePack.catalog.bytes,
    totalResults: null, queryScopedCount: metnochain.sendJudgePack.catalog.totalResults,
    sampleCount: metnochain.sendJudgePack.catalog.sampleCount, entryKeys: metnochain.entryKeys,
    sendJudge: 'ready', baweiVerdict: metnochain.bawei.verdict, trueReadback: stageDone(metnochain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...metnochain.pendingItems,
      `queryScopedCount=${metnochain.sendJudgePack.catalog.totalResults} 为 ${metnochain.sendJudgePack.catalog.totalResultsScope},totalResults=null 不垫数`],
  };
  // 第四十六门 MLB 球队:真链总装 8/8 pass,30 为 sportId=1 2026 清单口径单列不计总数和
  const mlbchain = assembleMlbTeamsTrueChain(input.mlb);
  const mlbDoor: DoorOverview = {
    source: 'mlb-teams', door: 'official-open-api', endpoint: mlbchain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: mlbchain.catalogSha256, bytes: mlbchain.sendJudgePack.catalog.bytes,
    totalResults: null, queryScopedCount: mlbchain.sendJudgePack.catalog.totalResults,
    sampleCount: mlbchain.sendJudgePack.catalog.sampleCount, entryKeys: mlbchain.entryKeys.map(String),
    sendJudge: 'ready', baweiVerdict: mlbchain.bawei.verdict, trueReadback: stageDone(mlbchain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...mlbchain.pendingItems,
      `queryScopedCount=${mlbchain.sendJudgePack.catalog.totalResults} 为 ${mlbchain.sendJudgePack.catalog.totalResultsScope},totalResults=null 不垫数`],
  };
  // 第四十七门 NOAA 航空天气 METAR:真链总装 8/8 pass,响应不回总数 totalResults=null
  const awcchain = assembleAwcMetarTrueChain(input.awcmetar);
  const awcmetarDoor: DoorOverview = {
    source: 'awc-metar', door: 'official-open-api', endpoint: awcchain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: awcchain.catalogSha256, bytes: awcchain.sendJudgePack.catalog.bytes,
    totalResults: null, sampleCount: awcchain.sendJudgePack.catalog.sampleCount, entryKeys: awcchain.entryKeys,
    sendJudge: 'ready', baweiVerdict: awcchain.bawei.verdict, trueReadback: stageDone(awcchain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...awcchain.pendingItems,
      `totalResults=null:${awcchain.sendJudgePack.catalog.totalResultsScope},不垫数`],
  };
  // 真接线扩接第一批(掌舵人2026-12-25 14:38令·liudi-real-s1w1-1225):第四十八至五十七门逐门真链对账接进总览
  // 第四十八门 crates.io:真链总装 8/8 pass,423264 为 meta.total 注册表 crate 总数计入总数和
  const crateschain = assembleCratesIoTrueChain(input.cratesio);
  const cratesioDoor: DoorOverview = {
    source: 'crates-io', door: 'official-open-api', endpoint: crateschain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: crateschain.catalogSha256, bytes: crateschain.sendJudgePack.catalog.bytes,
    totalResults: crateschain.sendJudgePack.catalog.totalResults,
    sampleCount: crateschain.sendJudgePack.catalog.sampleCount, entryKeys: crateschain.entryKeys,
    sendJudge: 'ready', baweiVerdict: crateschain.bawei.verdict, trueReadback: stageDone(crateschain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...crateschain.pendingItems,
      `totalResults=${crateschain.sendJudgePack.catalog.totalResults} 为 ${crateschain.sendJudgePack.catalog.totalResultsScope}`],
  };
  // 第四十九门 iNaturalist:真链总装 8/8 pass,27583 为 taxon_name=Panthera leo 查询口径单列不计总数和
  const inatchain = assembleINaturalistTrueChain(input.inaturalist);
  const inaturalistDoor: DoorOverview = {
    source: 'inaturalist-observations', door: 'official-open-api', endpoint: inatchain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: inatchain.catalogSha256, bytes: inatchain.sendJudgePack.catalog.bytes,
    totalResults: null, queryScopedCount: inatchain.sendJudgePack.catalog.totalResults,
    sampleCount: inatchain.sendJudgePack.catalog.sampleCount, entryKeys: inatchain.entryKeys.map(String),
    sendJudge: 'ready', baweiVerdict: inatchain.bawei.verdict, trueReadback: stageDone(inatchain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...inatchain.pendingItems,
      `queryScopedCount=${inatchain.sendJudgePack.catalog.totalResults} 为 ${inatchain.sendJudgePack.catalog.totalResultsScope},totalResults=null 不垫数`],
  };
  // 第五十门 ChEMBL:真链总装 8/8 pass,2921148 为 page_meta.total_count 分子记录总数计入总数和
  const chemblchain = assembleChemblTrueChain(input.chembl);
  const chemblDoor: DoorOverview = {
    source: 'chembl-molecule', door: 'official-open-api', endpoint: chemblchain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: chemblchain.catalogSha256, bytes: chemblchain.sendJudgePack.catalog.bytes,
    totalResults: chemblchain.sendJudgePack.catalog.totalResults,
    sampleCount: chemblchain.sendJudgePack.catalog.sampleCount, entryKeys: chemblchain.entryKeys,
    sendJudge: 'ready', baweiVerdict: chemblchain.bawei.verdict, trueReadback: stageDone(chemblchain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...chemblchain.pendingItems,
      `totalResults=${chemblchain.sendJudgePack.catalog.totalResults} 为 ${chemblchain.sendJudgePack.catalog.totalResultsScope}`],
  };
  // 第五十一门 DataCite:真链总装 8/8 pass,656047 为 query=climate 查询口径单列不计总数和
  const datacitechain = assembleDataCiteTrueChain(input.datacite);
  const dataciteDoor: DoorOverview = {
    source: 'datacite-dois', door: 'official-open-api', endpoint: datacitechain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: datacitechain.catalogSha256, bytes: datacitechain.sendJudgePack.catalog.bytes,
    totalResults: null, queryScopedCount: datacitechain.sendJudgePack.catalog.totalResults,
    sampleCount: datacitechain.sendJudgePack.catalog.sampleCount, entryKeys: datacitechain.entryKeys,
    sendJudge: 'ready', baweiVerdict: datacitechain.bawei.verdict, trueReadback: stageDone(datacitechain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...datacitechain.pendingItems,
      `queryScopedCount=${datacitechain.sendJudgePack.catalog.totalResults} 为 ${datacitechain.sendJudgePack.catalog.totalResultsScope},totalResults=null 不垫数`],
  };
  // 第五十二门 GLEIF LEI:真链总装 8/8 pass,3540294 为 meta.pagination.total LEI 记录总数计入总数和
  const gleifchain = assembleGleifTrueChain(input.gleif);
  const gleifDoor: DoorOverview = {
    source: 'gleif-lei-records', door: 'official-open-api', endpoint: gleifchain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: gleifchain.catalogSha256, bytes: gleifchain.sendJudgePack.catalog.bytes,
    totalResults: gleifchain.sendJudgePack.catalog.totalResults,
    sampleCount: gleifchain.sendJudgePack.catalog.sampleCount, entryKeys: gleifchain.entryKeys,
    sendJudge: 'ready', baweiVerdict: gleifchain.bawei.verdict, trueReadback: stageDone(gleifchain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...gleifchain.pendingItems,
      `totalResults=${gleifchain.sendJudgePack.catalog.totalResults} 为 ${gleifchain.sendJudgePack.catalog.totalResultsScope}`],
  };
  // 第五十三门 ORCID:真链总装 8/8 pass,55584 为 affiliation-org-name 牛津大学查询口径单列不计总数和
  const orcidchain = assembleOrcidTrueChain(input.orcid);
  const orcidDoor: DoorOverview = {
    source: 'orcid-expanded-search', door: 'official-open-api', endpoint: orcidchain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: orcidchain.catalogSha256, bytes: orcidchain.sendJudgePack.catalog.bytes,
    totalResults: null, queryScopedCount: orcidchain.sendJudgePack.catalog.totalResults,
    sampleCount: orcidchain.sendJudgePack.catalog.sampleCount, entryKeys: orcidchain.entryKeys,
    sendJudge: 'ready', baweiVerdict: orcidchain.bawei.verdict, trueReadback: stageDone(orcidchain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...orcidchain.pendingItems,
      `queryScopedCount=${orcidchain.sendJudgePack.catalog.totalResults} 为 ${orcidchain.sendJudgePack.catalog.totalResultsScope},totalResults=null 不垫数`],
  };
  // 第五十四门 Internet Archive:真链总装 8/8 pass,26095808 为 mediatype:texts AND language:eng 查询口径单列不计总数和
  const iachain = assembleInternetArchiveTrueChain(input.internetarchive);
  const internetarchiveDoor: DoorOverview = {
    source: 'internet-archive', door: 'official-open-api', endpoint: iachain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: iachain.catalogSha256, bytes: iachain.sendJudgePack.catalog.bytes,
    totalResults: null, queryScopedCount: iachain.sendJudgePack.catalog.totalResults,
    sampleCount: iachain.sendJudgePack.catalog.sampleCount, entryKeys: iachain.entryKeys,
    sendJudge: 'ready', baweiVerdict: iachain.bawei.verdict, trueReadback: stageDone(iachain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...iachain.pendingItems,
      `queryScopedCount=${iachain.sendJudgePack.catalog.totalResults} 为 ${iachain.sendJudgePack.catalog.totalResultsScope},totalResults=null 不垫数`],
  };
  // 第五十五门 DOAJ:真链总装 8/8 pass,60686 为 title:climate 查询口径单列不计总数和
  const doajchain = assembleDoajTrueChain(input.doaj);
  const doajDoor: DoorOverview = {
    source: 'doaj-articles', door: 'official-open-api', endpoint: doajchain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: doajchain.catalogSha256, bytes: doajchain.sendJudgePack.catalog.bytes,
    totalResults: null, queryScopedCount: doajchain.sendJudgePack.catalog.totalResults,
    sampleCount: doajchain.sendJudgePack.catalog.sampleCount, entryKeys: doajchain.entryKeys,
    sendJudge: 'ready', baweiVerdict: doajchain.bawei.verdict, trueReadback: stageDone(doajchain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...doajchain.pendingItems,
      `queryScopedCount=${doajchain.sendJudgePack.catalog.totalResults} 为 ${doajchain.sendJudgePack.catalog.totalResultsScope},totalResults=null 不垫数`],
  };
  // 第五十六门 ROR:真链总装 8/8 pass,602 为 GB+education 查询口径单列不计总数和
  const rorchain = assembleRorTrueChain(input.ror);
  const rorDoor: DoorOverview = {
    source: 'ror-organizations', door: 'official-open-api', endpoint: rorchain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: rorchain.catalogSha256, bytes: rorchain.sendJudgePack.catalog.bytes,
    totalResults: null, queryScopedCount: rorchain.sendJudgePack.catalog.totalResults,
    sampleCount: rorchain.sendJudgePack.catalog.sampleCount, entryKeys: rorchain.entryKeys,
    sendJudge: 'ready', baweiVerdict: rorchain.bawei.verdict, trueReadback: stageDone(rorchain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...rorchain.pendingItems,
      `queryScopedCount=${rorchain.sendJudgePack.catalog.totalResults} 为 ${rorchain.sendJudgePack.catalog.totalResultsScope},totalResults=null 不垫数`],
  };
  // 第五十七门 HDX:真链总装 8/8 pass,2988 为 package_search q=climate 查询口径单列不计总数和
  const hdxchain = assembleHdxTrueChain(input.hdx);
  const hdxDoor: DoorOverview = {
    source: 'hdx-datasets', door: 'official-open-api', endpoint: hdxchain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: hdxchain.catalogSha256, bytes: hdxchain.sendJudgePack.catalog.bytes,
    totalResults: null, queryScopedCount: hdxchain.sendJudgePack.catalog.totalResults,
    sampleCount: hdxchain.sendJudgePack.catalog.sampleCount, entryKeys: hdxchain.entryKeys,
    sendJudge: 'ready', baweiVerdict: hdxchain.bawei.verdict, trueReadback: stageDone(hdxchain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...hdxchain.pendingItems,
      `queryScopedCount=${hdxchain.sendJudgePack.catalog.totalResults} 为 ${hdxchain.sendJudgePack.catalog.totalResultsScope},totalResults=null 不垫数`],
  };
  // 真接线扩接第二批(掌舵人2026-12-25 14:38令开始真接线、14:40全权授权·liudi-real-s1w2-1225):第五十八至六十七门逐门真链对账接进总览
  // 第五十八门 AdviceSlip:真链总装 8/8 pass,11 为 query=life 查询口径单列不计总数和
  const adviceslipchain = assembleAdviceSlipSearchTrueChain(input.adviceslip);
  const adviceslipDoor: DoorOverview = {
    source: 'adviceslip-search', door: 'official-open-api', endpoint: adviceslipchain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: adviceslipchain.catalogSha256, bytes: adviceslipchain.sendJudgePack.catalog.bytes,
    totalResults: null, queryScopedCount: adviceslipchain.sendJudgePack.catalog.totalResults,
    sampleCount: adviceslipchain.sendJudgePack.catalog.sampleCount, entryKeys: adviceslipchain.entryKeys.map(String),
    sendJudge: 'ready', baweiVerdict: adviceslipchain.bawei.verdict, trueReadback: stageDone(adviceslipchain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...adviceslipchain.pendingItems,
      `queryScopedCount=${adviceslipchain.sendJudgePack.catalog.totalResults} 为 ${adviceslipchain.sendJudgePack.catalog.totalResultsScope},totalResults=null 不垫数`],
  };
  // 第五十九门 Agify:真链总装 8/8 pass,接口不回总数 totalResults=null
  const agifychain = assembleAgifyNameAgeTrueChain(input.agify);
  const agifyDoor: DoorOverview = {
    source: 'agify-name-age', door: 'official-open-api', endpoint: agifychain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: agifychain.catalogSha256, bytes: agifychain.sendJudgePack.catalog.bytes,
    totalResults: null,
    sampleCount: agifychain.sendJudgePack.catalog.sampleCount, entryKeys: agifychain.entryKeys,
    sendJudge: 'ready', baweiVerdict: agifychain.bawei.verdict, trueReadback: stageDone(agifychain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...agifychain.pendingItems,
      `totalResults=null:${agifychain.sendJudgePack.catalog.totalResultsScope},不垫数`],
  };
  // 第六十门 Arch Linux 软件包:真链总装 8/8 pass,2410 为 q=python 查询口径单列不计总数和
  const archchain = assembleArchLinuxTrueChain(input.archlinux);
  const archlinuxDoor: DoorOverview = {
    source: 'archlinux-packages', door: 'official-open-api', endpoint: archchain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: archchain.catalogSha256, bytes: archchain.sendJudgePack.catalog.bytes,
    totalResults: null, queryScopedCount: archchain.sendJudgePack.catalog.totalResults,
    sampleCount: archchain.sendJudgePack.catalog.sampleCount, entryKeys: archchain.entryKeys,
    sendJudge: 'ready', baweiVerdict: archchain.bawei.verdict, trueReadback: stageDone(archchain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...archchain.pendingItems,
      `queryScopedCount=${archchain.sendJudgePack.catalog.totalResults} 为 ${archchain.sendJudgePack.catalog.totalResultsScope},totalResults=null 不垫数`],
  };
  // 第六十一门 Art Institute of Chicago:真链总装 8/8 pass,133668 为 pagination.total 作品总数计入总数和
  const articchain = assembleArticArtworksTrueChain(input.artic);
  const articDoor: DoorOverview = {
    source: 'artic-artworks', door: 'official-open-api', endpoint: articchain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: articchain.catalogSha256, bytes: articchain.sendJudgePack.catalog.bytes,
    totalResults: articchain.sendJudgePack.catalog.totalResults,
    sampleCount: articchain.sendJudgePack.catalog.sampleCount, entryKeys: articchain.entryKeys.map(String),
    sendJudge: 'ready', baweiVerdict: articchain.bawei.verdict, trueReadback: stageDone(articchain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...articchain.pendingItems,
      `totalResults=${articchain.sendJudgePack.catalog.totalResults} 为 ${articchain.sendJudgePack.catalog.totalResultsScope}`],
  };
  // 第六十二门 bioRxiv:真链总装 8/8 pass,1016 为日期区间口径单列不计总数和
  const biorxivchain = assembleBiorxivPreprintsTrueChain(input.biorxiv);
  const biorxivDoor: DoorOverview = {
    source: 'biorxiv-preprints', door: 'official-open-api', endpoint: biorxivchain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: biorxivchain.catalogSha256, bytes: biorxivchain.sendJudgePack.catalog.bytes,
    totalResults: null, queryScopedCount: biorxivchain.sendJudgePack.catalog.totalResults,
    sampleCount: biorxivchain.sendJudgePack.catalog.sampleCount, entryKeys: biorxivchain.entryKeys,
    sendJudge: 'ready', baweiVerdict: biorxivchain.bawei.verdict, trueReadback: stageDone(biorxivchain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...biorxivchain.pendingItems,
      `queryScopedCount=${biorxivchain.sendJudgePack.catalog.totalResults} 为 ${biorxivchain.sendJudgePack.catalog.totalResultsScope},totalResults=null 不垫数`],
  };
  // 第六十三门 Bitbucket:真链总装 8/8 pass,406 为 atlassian 工作区口径单列不计总数和
  const bbchain = assembleBitbucketRepositoriesTrueChain(input.bitbucket);
  const bitbucketDoor: DoorOverview = {
    source: 'bitbucket-repositories', door: 'official-open-api', endpoint: bbchain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: bbchain.catalogSha256, bytes: bbchain.sendJudgePack.catalog.bytes,
    totalResults: null, queryScopedCount: bbchain.sendJudgePack.catalog.totalResults,
    sampleCount: bbchain.sendJudgePack.catalog.sampleCount, entryKeys: bbchain.entryKeys,
    sendJudge: 'ready', baweiVerdict: bbchain.bawei.verdict, trueReadback: stageDone(bbchain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...bbchain.pendingItems,
      `queryScopedCount=${bbchain.sendJudgePack.catalog.totalResults} 为 ${bbchain.sendJudgePack.catalog.totalResultsScope},totalResults=null 不垫数`],
  };
  // 第六十四门 Bright Sky:真链总装 8/8 pass,接口不回总数 totalResults=null
  const brightchain = assembleBrightskySourcesTrueChain(input.brightsky);
  const brightskyDoor: DoorOverview = {
    source: 'brightsky-sources', door: 'official-open-api', endpoint: brightchain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: brightchain.catalogSha256, bytes: brightchain.sendJudgePack.catalog.bytes,
    totalResults: null,
    sampleCount: brightchain.sendJudgePack.catalog.sampleCount, entryKeys: brightchain.entryKeys.map(String),
    sendJudge: 'ready', baweiVerdict: brightchain.bawei.verdict, trueReadback: stageDone(brightchain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...brightchain.pendingItems,
      `totalResults=null:${brightchain.sendJudgePack.catalog.totalResultsScope},不垫数`],
  };
  // 第六十五门 Canada Open Data:真链总装 8/8 pass,2912 为 q=climate 查询口径单列不计总数和
  const canadachain = assembleCanadaOpenDataPackagesTrueChain(input.canadaopendata);
  const canadaopendataDoor: DoorOverview = {
    source: 'canada-open-data-packages', door: 'official-open-api', endpoint: canadachain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: canadachain.catalogSha256, bytes: canadachain.sendJudgePack.catalog.bytes,
    totalResults: null, queryScopedCount: canadachain.sendJudgePack.catalog.totalResults,
    sampleCount: canadachain.sendJudgePack.catalog.sampleCount, entryKeys: canadachain.entryKeys,
    sendJudge: 'ready', baweiVerdict: canadachain.bawei.verdict, trueReadback: stageDone(canadachain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...canadachain.pendingItems,
      `queryScopedCount=${canadachain.sendJudgePack.catalog.totalResults} 为 ${canadachain.sendJudgePack.catalog.totalResultsScope},totalResults=null 不垫数`],
  };
  // 第六十六门 Catalogue of Life:真链总装 8/8 pass,65722 为数据集注册表总数计入总数和
  const colchain = assembleCatalogueOfLifeTrueChain(input.catalogueoflife);
  const catalogueoflifeDoor: DoorOverview = {
    source: 'catalogue-of-life-datasets', door: 'official-open-api', endpoint: colchain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: colchain.catalogSha256, bytes: colchain.sendJudgePack.catalog.bytes,
    totalResults: colchain.sendJudgePack.catalog.totalResults,
    sampleCount: colchain.sendJudgePack.catalog.sampleCount, entryKeys: colchain.entryKeys.map(String),
    sendJudge: 'ready', baweiVerdict: colchain.bawei.verdict, trueReadback: stageDone(colchain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...colchain.pendingItems,
      `totalResults=${colchain.sendJudgePack.catalog.totalResults} 为 ${colchain.sendJudgePack.catalog.totalResultsScope}`],
  };
  // 第六十七门 CatFact 品种:真链总装 8/8 pass,98 为全部猫品种总数计入总数和
  const catfactchain = assembleCatFactBreedsTrueChain(input.catfact);
  const catfactDoor: DoorOverview = {
    source: 'catfact-breeds', door: 'official-open-api', endpoint: catfactchain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: catfactchain.catalogSha256, bytes: catfactchain.sendJudgePack.catalog.bytes,
    totalResults: catfactchain.sendJudgePack.catalog.totalResults,
    sampleCount: catfactchain.sendJudgePack.catalog.sampleCount, entryKeys: catfactchain.entryKeys,
    sendJudge: 'ready', baweiVerdict: catfactchain.bawei.verdict, trueReadback: stageDone(catfactchain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...catfactchain.pendingItems,
      `totalResults=${catfactchain.sendJudgePack.catalog.totalResults} 为 ${catfactchain.sendJudgePack.catalog.totalResultsScope}`],
  };
  // 第六十八门 CelesTrak 空间站:真链总装 8/8 pass,queryScopedCount=${celestrakchain.sendJudgePack.catalog.totalResults} 为 ${celestrakchain.sendJudgePack.catalog.totalResultsScope},totalResults=null 不垫数
  const celestrakchain = assembleCelestrakStationsTrueChain(input.celestrak);
  const celestrakDoor: DoorOverview = {
    source: 'celestrak-stations', door: 'official-open-api', endpoint: celestrakchain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: celestrakchain.catalogSha256, bytes: celestrakchain.sendJudgePack.catalog.bytes,
    totalResults: null, queryScopedCount: celestrakchain.sendJudgePack.catalog.totalResults,
    sampleCount: celestrakchain.sendJudgePack.catalog.sampleCount, entryKeys: celestrakchain.entryKeys,
    sendJudge: 'ready', baweiVerdict: celestrakchain.bawei.verdict, trueReadback: stageDone(celestrakchain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...celestrakchain.pendingItems,
      `queryScopedCount=${celestrakchain.sendJudgePack.catalog.totalResults} 为 ${celestrakchain.sendJudgePack.catalog.totalResultsScope},totalResults=null 不垫数`],
  };
  // 第六十九门 CERN Open Data:真链总装 8/8 pass,totalResults=${cernchain.sendJudgePack.catalog.totalResults} 为 ${cernchain.sendJudgePack.catalog.totalResultsScope}
  const cernchain = assembleCernOpendataTrueChain(input.cern);
  const cernDoor: DoorOverview = {
    source: 'cern-opendata-records', door: 'official-open-api', endpoint: cernchain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: cernchain.catalogSha256, bytes: cernchain.sendJudgePack.catalog.bytes,
    totalResults: cernchain.sendJudgePack.catalog.totalResults,
    sampleCount: cernchain.sendJudgePack.catalog.sampleCount, entryKeys: cernchain.entryKeys,
    sendJudge: 'ready', baweiVerdict: cernchain.bawei.verdict, trueReadback: stageDone(cernchain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...cernchain.pendingItems,
      `totalResults=${cernchain.sendJudgePack.catalog.totalResults} 为 ${cernchain.sendJudgePack.catalog.totalResultsScope}`],
  };
  // 第七十门 CFPB 投诉:真链总装 8/8 pass,queryScopedCount=${cfpbchain.sendJudgePack.catalog.totalResults} 为 ${cfpbchain.sendJudgePack.catalog.totalResultsScope},totalResults=null 不垫数
  const cfpbchain = assembleCfpbTrueChain(input.cfpb);
  const cfpbDoor: DoorOverview = {
    source: 'cfpb-complaints', door: 'official-open-api', endpoint: cfpbchain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: cfpbchain.catalogSha256, bytes: cfpbchain.sendJudgePack.catalog.bytes,
    totalResults: null, queryScopedCount: cfpbchain.sendJudgePack.catalog.totalResults,
    sampleCount: cfpbchain.sendJudgePack.catalog.sampleCount, entryKeys: cfpbchain.entryKeys,
    sendJudge: 'ready', baweiVerdict: cfpbchain.bawei.verdict, trueReadback: stageDone(cfpbchain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...cfpbchain.pendingItems,
      `queryScopedCount=${cfpbchain.sendJudgePack.catalog.totalResults} 为 ${cfpbchain.sendJudgePack.catalog.totalResultsScope},totalResults=null 不垫数`],
  };
  // 第七十一门 Chess.com 排行榜:真链总装 8/8 pass,queryScopedCount=${chesscomchain.sendJudgePack.catalog.totalResults} 为 ${chesscomchain.sendJudgePack.catalog.totalResultsScope},totalResults=null 不垫数
  const chesscomchain = assembleChesscomLeaderboardsTrueChain(input.chesscom);
  const chesscomDoor: DoorOverview = {
    source: 'chesscom-leaderboards', door: 'official-open-api', endpoint: chesscomchain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: chesscomchain.catalogSha256, bytes: chesscomchain.sendJudgePack.catalog.bytes,
    totalResults: null, queryScopedCount: chesscomchain.sendJudgePack.catalog.totalResults,
    sampleCount: chesscomchain.sendJudgePack.catalog.sampleCount, entryKeys: chesscomchain.entryKeys,
    sendJudge: 'ready', baweiVerdict: chesscomchain.bawei.verdict, trueReadback: stageDone(chesscomchain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...chesscomchain.pendingItems,
      `queryScopedCount=${chesscomchain.sendJudgePack.catalog.totalResults} 为 ${chesscomchain.sendJudgePack.catalog.totalResultsScope},totalResults=null 不垫数`],
  };
  // 第七十二门 Chuck Norris 分类:真链总装 8/8 pass,totalResults=null:${chucknorrischain.sendJudgePack.catalog.totalResultsScope},不垫数
  const chucknorrischain = assembleChucknorrisCategoriesTrueChain(input.chucknorris);
  const chucknorrisDoor: DoorOverview = {
    source: 'chucknorris-categories', door: 'official-open-api', endpoint: chucknorrischain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: chucknorrischain.catalogSha256, bytes: chucknorrischain.sendJudgePack.catalog.bytes,
    totalResults: null,
    sampleCount: chucknorrischain.sendJudgePack.catalog.sampleCount, entryKeys: chucknorrischain.entryKeys,
    sendJudge: 'ready', baweiVerdict: chucknorrischain.bawei.verdict, trueReadback: stageDone(chucknorrischain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...chucknorrischain.pendingItems,
      `totalResults=null:${chucknorrischain.sendJudgePack.catalog.totalResultsScope},不垫数`],
  };
  // 第七十三门 CISA KEV:真链总装 8/8 pass,totalResults=${cisachain.sendJudgePack.catalog.totalResults} 为 ${cisachain.sendJudgePack.catalog.totalResultsScope}
  const cisachain = assembleCisaKevTrueChain(input.cisa);
  const cisaDoor: DoorOverview = {
    source: 'cisa-kev', door: 'official-open-api', endpoint: cisachain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: cisachain.catalogSha256, bytes: cisachain.sendJudgePack.catalog.bytes,
    totalResults: cisachain.sendJudgePack.catalog.totalResults,
    sampleCount: cisachain.sendJudgePack.catalog.sampleCount, entryKeys: cisachain.entryKeys,
    sendJudge: 'ready', baweiVerdict: cisachain.bawei.verdict, trueReadback: stageDone(cisachain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...cisachain.pendingItems,
      `totalResults=${cisachain.sendJudgePack.catalog.totalResults} 为 ${cisachain.sendJudgePack.catalog.totalResultsScope}`],
  };
  // 第七十四门 CityBikes 网络:真链总装 8/8 pass,totalResults=${citybikeschain.sendJudgePack.catalog.totalResults} 为 ${citybikeschain.sendJudgePack.catalog.totalResultsScope}
  const citybikeschain = assembleCityBikesTrueChain(input.citybikes);
  const citybikesDoor: DoorOverview = {
    source: 'citybikes-networks', door: 'official-open-api', endpoint: citybikeschain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: citybikeschain.catalogSha256, bytes: citybikeschain.sendJudgePack.catalog.bytes,
    totalResults: citybikeschain.sendJudgePack.catalog.totalResults,
    sampleCount: citybikeschain.sendJudgePack.catalog.sampleCount, entryKeys: citybikeschain.entryKeys,
    sendJudge: 'ready', baweiVerdict: citybikeschain.bawei.verdict, trueReadback: stageDone(citybikeschain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...citybikeschain.pendingItems,
      `totalResults=${citybikeschain.sendJudgePack.catalog.totalResults} 为 ${citybikeschain.sendJudgePack.catalog.totalResultsScope}`],
  };
  // 第七十五门 ClinicalTables RxTerms:真链总装 8/8 pass,queryScopedCount=${clinicaltableschain.sendJudgePack.catalog.totalResults} 为 ${clinicaltableschain.sendJudgePack.catalog.totalResultsScope},totalResults=null 不垫数
  const clinicaltableschain = assembleClinicalTablesRxTermsTrueChain(input.clinicaltables);
  const clinicaltablesDoor: DoorOverview = {
    source: 'clinicaltables-rxterms', door: 'official-open-api', endpoint: clinicaltableschain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: clinicaltableschain.catalogSha256, bytes: clinicaltableschain.sendJudgePack.catalog.bytes,
    totalResults: null, queryScopedCount: clinicaltableschain.sendJudgePack.catalog.totalResults,
    sampleCount: clinicaltableschain.sendJudgePack.catalog.sampleCount, entryKeys: clinicaltableschain.entryKeys,
    sendJudge: 'ready', baweiVerdict: clinicaltableschain.bawei.verdict, trueReadback: stageDone(clinicaltableschain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...clinicaltableschain.pendingItems,
      `queryScopedCount=${clinicaltableschain.sendJudgePack.catalog.totalResults} 为 ${clinicaltableschain.sendJudgePack.catalog.totalResultsScope},totalResults=null 不垫数`],
  };
  // 第七十六门 CMS Provider Datasets:真链总装 8/8 pass,totalResults=${cmschain.sendJudgePack.catalog.totalResults} 为 ${cmschain.sendJudgePack.catalog.totalResultsScope}
  const cmschain = assembleCmsProviderDatasetsTrueChain(input.cms);
  const cmsDoor: DoorOverview = {
    source: 'cms-provider-datasets', door: 'official-open-api', endpoint: cmschain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: cmschain.catalogSha256, bytes: cmschain.sendJudgePack.catalog.bytes,
    totalResults: cmschain.sendJudgePack.catalog.totalResults,
    sampleCount: cmschain.sendJudgePack.catalog.sampleCount, entryKeys: cmschain.entryKeys,
    sendJudge: 'ready', baweiVerdict: cmschain.bawei.verdict, trueReadback: stageDone(cmschain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...cmschain.pendingItems,
      `totalResults=${cmschain.sendJudgePack.catalog.totalResults} 为 ${cmschain.sendJudgePack.catalog.totalResultsScope}`],
  };
  // 第七十七门 Codeforces 竞赛:真链总装 8/8 pass,queryScopedCount=${codeforceschain.sendJudgePack.catalog.totalResults} 为 ${codeforceschain.sendJudgePack.catalog.totalResultsScope},totalResults=null 不垫数
  const codeforceschain = assembleCodeforcesContestsTrueChain(input.codeforces);
  const codeforcesDoor: DoorOverview = {
    source: 'codeforces-contests', door: 'official-open-api', endpoint: codeforceschain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: codeforceschain.catalogSha256, bytes: codeforceschain.sendJudgePack.catalog.bytes,
    totalResults: null, queryScopedCount: codeforceschain.sendJudgePack.catalog.totalResults,
    sampleCount: codeforceschain.sendJudgePack.catalog.sampleCount, entryKeys: codeforceschain.entryKeys,
    sendJudge: 'ready', baweiVerdict: codeforceschain.bawei.verdict, trueReadback: stageDone(codeforceschain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...codeforceschain.pendingItems,
      `queryScopedCount=${codeforceschain.sendJudgePack.catalog.totalResults} 为 ${codeforceschain.sendJudgePack.catalog.totalResultsScope},totalResults=null 不垫数`],
  };
  // 第七十八门 Coinbase 货币:真链总装 8/8 pass,totalResults=null:${coinbasechain.sendJudgePack.catalog.totalResultsScope},不垫数
  const coinbasechain = assembleCoinbaseTrueChain(input.coinbase);
  const coinbaseDoor: DoorOverview = {
    source: 'coinbase-currencies', door: 'official-open-api', endpoint: coinbasechain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: coinbasechain.catalogSha256, bytes: coinbasechain.sendJudgePack.catalog.bytes,
    totalResults: null,
    sampleCount: coinbasechain.sendJudgePack.catalog.sampleCount, entryKeys: coinbasechain.entryKeys,
    sendJudge: 'ready', baweiVerdict: coinbasechain.bawei.verdict, trueReadback: stageDone(coinbasechain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...coinbasechain.pendingItems,
      `totalResults=null:${coinbasechain.sendJudgePack.catalog.totalResultsScope},不垫数`],
  };
  // 第七十九门 CoinPaprika 币种:真链总装 8/8 pass,totalResults=null:${coinpaprikachain.sendJudgePack.catalog.totalResultsScope},不垫数
  const coinpaprikachain = assembleCoinpaprikaCoinsTrueChain(input.coinpaprika);
  const coinpaprikaDoor: DoorOverview = {
    source: 'coinpaprika-coins', door: 'official-open-api', endpoint: coinpaprikachain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: coinpaprikachain.catalogSha256, bytes: coinpaprikachain.sendJudgePack.catalog.bytes,
    totalResults: null,
    sampleCount: coinpaprikachain.sendJudgePack.catalog.sampleCount, entryKeys: coinpaprikachain.entryKeys,
    sendJudge: 'ready', baweiVerdict: coinpaprikachain.bawei.verdict, trueReadback: stageDone(coinpaprikachain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...coinpaprikachain.pendingItems,
      `totalResults=null:${coinpaprikachain.sendJudgePack.catalog.totalResultsScope},不垫数`],
  };
  // 第八十门 DailyMed SPL 标签:真链总装 8/8 pass,totalResults=${dailymedchain.sendJudgePack.catalog.totalResults} 为 ${dailymedchain.sendJudgePack.catalog.totalResultsScope}
  const dailymedchain = assembleDailyMedTrueChain(input.dailymed);
  const dailymedDoor: DoorOverview = {
    source: 'dailymed-spls', door: 'official-open-api', endpoint: dailymedchain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: dailymedchain.catalogSha256, bytes: dailymedchain.sendJudgePack.catalog.bytes,
    totalResults: dailymedchain.sendJudgePack.catalog.totalResults,
    sampleCount: dailymedchain.sendJudgePack.catalog.sampleCount, entryKeys: dailymedchain.entryKeys,
    sendJudge: 'ready', baweiVerdict: dailymedchain.bawei.verdict, trueReadback: stageDone(dailymedchain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...dailymedchain.pendingItems,
      `totalResults=${dailymedchain.sendJudgePack.catalog.totalResults} 为 ${dailymedchain.sendJudgePack.catalog.totalResultsScope}`],
  };
  // 第八十一门 data.gouv.fr 数据集:真链总装 8/8 pass,totalResults=${datagouvfrchain.sendJudgePack.catalog.totalResults} 为 ${datagouvfrchain.sendJudgePack.catalog.totalResultsScope}
  const datagouvfrchain = assembleDataGouvFrDatasetsTrueChain(input.datagouvfr);
  const datagouvfrDoor: DoorOverview = {
    source: 'datagouvfr-datasets', door: 'official-open-api', endpoint: datagouvfrchain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: datagouvfrchain.catalogSha256, bytes: datagouvfrchain.sendJudgePack.catalog.bytes,
    totalResults: datagouvfrchain.sendJudgePack.catalog.totalResults,
    sampleCount: datagouvfrchain.sendJudgePack.catalog.sampleCount, entryKeys: datagouvfrchain.entryKeys,
    sendJudge: 'ready', baweiVerdict: datagouvfrchain.bawei.verdict, trueReadback: stageDone(datagouvfrchain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...datagouvfrchain.pendingItems,
      `totalResults=${datagouvfrchain.sendJudgePack.catalog.totalResults} 为 ${datagouvfrchain.sendJudgePack.catalog.totalResultsScope}`],
  };
  // 第八十二门 data.gov.sg 气温:真链总装 8/8 pass,totalResults=null:${datagovsgchain.sendJudgePack.catalog.totalResultsScope},不垫数
  const datagovsgchain = assembleDatagovsgAirTemperatureTrueChain(input.datagovsg);
  const datagovsgDoor: DoorOverview = {
    source: 'datagovsg-air-temperature', door: 'official-open-api', endpoint: datagovsgchain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: datagovsgchain.catalogSha256, bytes: datagovsgchain.sendJudgePack.catalog.bytes,
    totalResults: null,
    sampleCount: datagovsgchain.sendJudgePack.catalog.sampleCount, entryKeys: datagovsgchain.entryKeys,
    sendJudge: 'ready', baweiVerdict: datagovsgchain.bawei.verdict, trueReadback: stageDone(datagovsgchain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...datagovsgchain.pendingItems,
      `totalResults=null:${datagovsgchain.sendJudgePack.catalog.totalResultsScope},不垫数`],
  };
  // 第八十三门 data.gov.uk 数据包:真链总装 8/8 pass,queryScopedCount=${datagovukchain.sendJudgePack.catalog.totalResults} 为 ${datagovukchain.sendJudgePack.catalog.totalResultsScope},totalResults=null 不垫数
  const datagovukchain = assembleDatagovukTrueChain(input.datagovuk);
  const datagovukDoor: DoorOverview = {
    source: 'datagovuk-packages', door: 'official-open-api', endpoint: datagovukchain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: datagovukchain.catalogSha256, bytes: datagovukchain.sendJudgePack.catalog.bytes,
    totalResults: null, queryScopedCount: datagovukchain.sendJudgePack.catalog.totalResults,
    sampleCount: datagovukchain.sendJudgePack.catalog.sampleCount, entryKeys: datagovukchain.entryKeys,
    sendJudge: 'ready', baweiVerdict: datagovukchain.bawei.verdict, trueReadback: stageDone(datagovukchain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...datagovukchain.pendingItems,
      `queryScopedCount=${datagovukchain.sendJudgePack.catalog.totalResults} 为 ${datagovukchain.sendJudgePack.catalog.totalResultsScope},totalResults=null 不垫数`],
  };
  // 第八十四门 Datamuse 词:真链总装 8/8 pass,totalResults=null:${datamusechain.sendJudgePack.catalog.totalResultsScope},不垫数
  const datamusechain = assembleDatamuseWordsTrueChain(input.datamuse);
  const datamuseDoor: DoorOverview = {
    source: 'datamuse-words', door: 'official-open-api', endpoint: datamusechain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: datamusechain.catalogSha256, bytes: datamusechain.sendJudgePack.catalog.bytes,
    totalResults: null,
    sampleCount: datamusechain.sendJudgePack.catalog.sampleCount, entryKeys: datamusechain.entryKeys,
    sendJudge: 'ready', baweiVerdict: datamusechain.bawei.verdict, trueReadback: stageDone(datamusechain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...datamusechain.pendingItems,
      `totalResults=null:${datamusechain.sendJudgePack.catalog.totalResultsScope},不垫数`],
  };
  // 第八十五门 DBnomics 数据集:真链总装 8/8 pass,queryScopedCount=${dbnomicschain.sendJudgePack.catalog.totalResults} 为 ${dbnomicschain.sendJudgePack.catalog.totalResultsScope},totalResults=null 不垫数
  const dbnomicschain = assembleDbnomicsTrueChain(input.dbnomics);
  const dbnomicsDoor: DoorOverview = {
    source: 'dbnomics-datasets', door: 'official-open-api', endpoint: dbnomicschain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: dbnomicschain.catalogSha256, bytes: dbnomicschain.sendJudgePack.catalog.bytes,
    totalResults: null, queryScopedCount: dbnomicschain.sendJudgePack.catalog.totalResults,
    sampleCount: dbnomicschain.sendJudgePack.catalog.sampleCount, entryKeys: dbnomicschain.entryKeys,
    sendJudge: 'ready', baweiVerdict: dbnomicschain.bawei.verdict, trueReadback: stageDone(dbnomicschain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...dbnomicschain.pendingItems,
      `queryScopedCount=${dbnomicschain.sendJudgePack.catalog.totalResults} 为 ${dbnomicschain.sendJudgePack.catalog.totalResultsScope},totalResults=null 不垫数`],
  };
  // 第八十六门 DBpedia 城市:真链总装 8/8 pass,totalResults=null:${dbpediachain.sendJudgePack.catalog.totalResultsScope},不垫数
  const dbpediachain = assembleDbpediaTrueChain(input.dbpedia);
  const dbpediaDoor: DoorOverview = {
    source: 'dbpedia-cities', door: 'official-open-api', endpoint: dbpediachain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: dbpediachain.catalogSha256, bytes: dbpediachain.sendJudgePack.catalog.bytes,
    totalResults: null,
    sampleCount: dbpediachain.sendJudgePack.catalog.sampleCount, entryKeys: dbpediachain.entryKeys,
    sendJudge: 'ready', baweiVerdict: dbpediachain.bawei.verdict, trueReadback: stageDone(dbpediachain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...dbpediachain.pendingItems,
      `totalResults=null:${dbpediachain.sendJudgePack.catalog.totalResultsScope},不垫数`],
  };
  // 第八十七门 Deezer 搜索:真链总装 8/8 pass,queryScopedCount=${deezerchain.sendJudgePack.catalog.totalResults} 为 ${deezerchain.sendJudgePack.catalog.totalResultsScope},totalResults=null 不垫数
  const deezerchain = assembleDeezerTrueChain(input.deezer);
  const deezerDoor: DoorOverview = {
    source: 'deezer-search', door: 'official-open-api', endpoint: deezerchain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: deezerchain.catalogSha256, bytes: deezerchain.sendJudgePack.catalog.bytes,
    totalResults: null, queryScopedCount: deezerchain.sendJudgePack.catalog.totalResults,
    sampleCount: deezerchain.sendJudgePack.catalog.sampleCount, entryKeys: deezerchain.entryKeys.map(String),
    sendJudge: 'ready', baweiVerdict: deezerchain.bawei.verdict, trueReadback: stageDone(deezerchain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...deezerchain.pendingItems,
      `queryScopedCount=${deezerchain.sendJudgePack.catalog.totalResults} 为 ${deezerchain.sendJudgePack.catalog.totalResultsScope},totalResults=null 不垫数`],
  };
  // 第八十八门 DeFiLlama 链:真链总装 8/8 pass,totalResults=null 不垫数
  const defillamachain = assembleDefillamaChainsTrueChain(input.defillama);
  const defillamaDoor: DoorOverview = {
    source: 'defillama-chains', door: 'official-open-api', endpoint: defillamachain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: defillamachain.catalogSha256, bytes: defillamachain.sendJudgePack.catalog.bytes,
    totalResults: null,
    sampleCount: defillamachain.sendJudgePack.catalog.sampleCount, entryKeys: defillamachain.entryKeys,
    sendJudge: 'ready', baweiVerdict: defillamachain.bawei.verdict, trueReadback: stageDone(defillamachain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...defillamachain.pendingItems,
      `totalResults=null:${defillamachain.sendJudgePack.catalog.totalResultsScope},不垫数`],
  };
  // 第八十九门 DEV.to 文章:真链总装 8/8 pass,totalResults=null 不垫数
  const devtochain = assembleDevToArticlesTrueChain(input.devto);
  const devtoDoor: DoorOverview = {
    source: 'devto-articles', door: 'official-open-api', endpoint: devtochain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: devtochain.catalogSha256, bytes: devtochain.sendJudgePack.catalog.bytes,
    totalResults: null,
    sampleCount: devtochain.sendJudgePack.catalog.sampleCount, entryKeys: devtochain.entryKeys,
    sendJudge: 'ready', baweiVerdict: devtochain.bawei.verdict, trueReadback: stageDone(devtochain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...devtochain.pendingItems,
      `totalResults=null:${devtochain.sendJudgePack.catalog.totalResultsScope},不垫数`],
  };
  // 第九十门 DictionaryAPI 词条:真链总装 8/8 pass,queryScopedCount 查询口径,totalResults=null 不垫数
  const dictionaryapichain = assembleDictionaryApiEntriesTrueChain(input.dictionaryapi);
  const dictionaryapiDoor: DoorOverview = {
    source: 'dictionaryapi-entries', door: 'official-open-api', endpoint: dictionaryapichain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: dictionaryapichain.catalogSha256, bytes: dictionaryapichain.sendJudgePack.catalog.bytes,
    totalResults: null, queryScopedCount: dictionaryapichain.sendJudgePack.catalog.totalResults,
    sampleCount: dictionaryapichain.sendJudgePack.catalog.sampleCount, entryKeys: dictionaryapichain.entryKeys,
    sendJudge: 'ready', baweiVerdict: dictionaryapichain.bawei.verdict, trueReadback: stageDone(dictionaryapichain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...dictionaryapichain.pendingItems,
      `queryScopedCount=${dictionaryapichain.sendJudgePack.catalog.totalResults} 为 ${dictionaryapichain.sendJudgePack.catalog.totalResultsScope},totalResults=null 不垫数`],
  };
  // 第九十一门 Digimon:真链总装 8/8 pass,totalResults=null 不垫数
  const digimonchain = assembleDigimonTrueChain(input.digimon);
  const digimonDoor: DoorOverview = {
    source: 'digimon', door: 'official-open-api', endpoint: digimonchain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: digimonchain.catalogSha256, bytes: digimonchain.sendJudgePack.catalog.bytes,
    totalResults: null,
    sampleCount: digimonchain.sendJudgePack.catalog.sampleCount, entryKeys: digimonchain.entryKeys,
    sendJudge: 'ready', baweiVerdict: digimonchain.bawei.verdict, trueReadback: stageDone(digimonchain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...digimonchain.pendingItems,
      `totalResults=null:${digimonchain.sendJudgePack.catalog.totalResultsScope},不垫数`],
  };
  // 第九十二门 Disney 角色:真链总装 8/8 pass,totalResults=null 不垫数
  const disneychain = assembleDisneyCharactersTrueChain(input.disney);
  const disneyDoor: DoorOverview = {
    source: 'disney-characters', door: 'official-open-api', endpoint: disneychain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: disneychain.catalogSha256, bytes: disneychain.sendJudgePack.catalog.bytes,
    totalResults: null,
    sampleCount: disneychain.sendJudgePack.catalog.sampleCount, entryKeys: disneychain.entryKeys.map(String),
    sendJudge: 'ready', baweiVerdict: disneychain.bawei.verdict, trueReadback: stageDone(disneychain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...disneychain.pendingItems,
      `totalResults=null:${disneychain.sendJudgePack.catalog.totalResultsScope},不垫数`],
  };
  // 第九十三门 Docker Hub 仓库:真链总装 8/8 pass,queryScopedCount 查询口径,totalResults=null 不垫数
  const dockerhubchain = assembleDockerHubRepositoriesTrueChain(input.dockerhub);
  const dockerhubDoor: DoorOverview = {
    source: 'docker-hub-repositories', door: 'official-open-api', endpoint: dockerhubchain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: dockerhubchain.catalogSha256, bytes: dockerhubchain.sendJudgePack.catalog.bytes,
    totalResults: null, queryScopedCount: dockerhubchain.sendJudgePack.catalog.totalResults,
    sampleCount: dockerhubchain.sendJudgePack.catalog.sampleCount, entryKeys: dockerhubchain.entryKeys,
    sendJudge: 'ready', baweiVerdict: dockerhubchain.bawei.verdict, trueReadback: stageDone(dockerhubchain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...dockerhubchain.pendingItems,
      `queryScopedCount=${dockerhubchain.sendJudgePack.catalog.totalResults} 为 ${dockerhubchain.sendJudgePack.catalog.totalResultsScope},totalResults=null 不垫数`],
  };
  // 第九十四门 DogAPI 犬种:真链总装 8/8 pass,totalResults 为注册表/清单口径
  const dogapichain = assembleDogapiBreedsTrueChain(input.dogapi);
  const dogapiDoor: DoorOverview = {
    source: 'dogapi-breeds', door: 'official-open-api', endpoint: dogapichain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: dogapichain.catalogSha256, bytes: dogapichain.sendJudgePack.catalog.bytes,
    totalResults: dogapichain.sendJudgePack.catalog.totalResults,
    sampleCount: dogapichain.sendJudgePack.catalog.sampleCount, entryKeys: dogapichain.entryKeys,
    sendJudge: 'ready', baweiVerdict: dogapichain.bawei.verdict, trueReadback: stageDone(dogapichain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...dogapichain.pendingItems,
      `totalResults=${dogapichain.sendJudgePack.catalog.totalResults} 为 ${dogapichain.sendJudgePack.catalog.totalResultsScope}`],
  };
  // 第九十五门 EBI OLS 本体:真链总装 8/8 pass,totalResults 为注册表/清单口径
  const ebiolschain = assembleEbiOlsTrueChain(input.ebiols);
  const ebiolsDoor: DoorOverview = {
    source: 'ebi-ols-ontologies', door: 'official-open-api', endpoint: ebiolschain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: ebiolschain.catalogSha256, bytes: ebiolschain.sendJudgePack.catalog.bytes,
    totalResults: ebiolschain.sendJudgePack.catalog.totalResults,
    sampleCount: ebiolschain.sendJudgePack.catalog.sampleCount, entryKeys: ebiolschain.entryKeys,
    sendJudge: 'ready', baweiVerdict: ebiolschain.bawei.verdict, trueReadback: stageDone(ebiolschain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...ebiolschain.pendingItems,
      `totalResults=${ebiolschain.sendJudgePack.catalog.totalResults} 为 ${ebiolschain.sendJudgePack.catalog.totalResultsScope}`],
  };
  // 第九十六门 ECB HICP:真链总装 8/8 pass,queryScopedCount 查询口径,totalResults=null 不垫数
  const ecbchain = assembleEcbIcpHicpTrueChain(input.ecb);
  const ecbDoor: DoorOverview = {
    source: 'ecb-icp-hicp', door: 'official-open-api', endpoint: ecbchain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: ecbchain.catalogSha256, bytes: ecbchain.sendJudgePack.catalog.bytes,
    totalResults: null, queryScopedCount: ecbchain.sendJudgePack.catalog.totalResults,
    sampleCount: ecbchain.sendJudgePack.catalog.sampleCount, entryKeys: ecbchain.entryKeys,
    sendJudge: 'ready', baweiVerdict: ecbchain.bawei.verdict, trueReadback: stageDone(ecbchain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...ecbchain.pendingItems,
      `queryScopedCount=${ecbchain.sendJudgePack.catalog.totalResults} 为 ${ecbchain.sendJudgePack.catalog.totalResultsScope},totalResults=null 不垫数`],
  };
  // 第九十七门 ECCC 气候站:真链总装 8/8 pass,totalResults 为注册表/清单口径
  const ecccchain = assembleEcccClimateStationsTrueChain(input.eccc);
  const ecccDoor: DoorOverview = {
    source: 'eccc-climate-stations', door: 'official-open-api', endpoint: ecccchain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: ecccchain.catalogSha256, bytes: ecccchain.sendJudgePack.catalog.bytes,
    totalResults: ecccchain.sendJudgePack.catalog.totalResults,
    sampleCount: ecccchain.sendJudgePack.catalog.sampleCount, entryKeys: ecccchain.entryKeys.map(String),
    sendJudge: 'ready', baweiVerdict: ecccchain.bawei.verdict, trueReadback: stageDone(ecccchain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...ecccchain.pendingItems,
      `totalResults=${ecccchain.sendJudgePack.catalog.totalResults} 为 ${ecccchain.sendJudgePack.catalog.totalResultsScope}`],
  };
  // 第九十八门 ecfr-titles:真链总装 8/8 pass,totalResults 为注册表/清单口径
  const ecfrchain = assembleEcfrTitlesTrueChain(input.ecfr);
  const ecfrDoor: DoorOverview = {
    source: 'ecfr-titles', door: 'official-open-api', endpoint: ecfrchain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: ecfrchain.catalogSha256, bytes: ecfrchain.sendJudgePack.catalog.bytes,
    totalResults: ecfrchain.sendJudgePack.catalog.totalResults,
    sampleCount: ecfrchain.sendJudgePack.catalog.sampleCount, entryKeys: ecfrchain.entryKeys.map(String),
    sendJudge: 'ready', baweiVerdict: ecfrchain.bawei.verdict, trueReadback: stageDone(ecfrchain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...ecfrchain.pendingItems,
      `totalResults=${ecfrchain.sendJudgePack.catalog.totalResults} 为 ${ecfrchain.sendJudgePack.catalog.totalResultsScope}`],
  };
  // 第九十九门 emojihub:真链总装 8/8 pass,totalResults=null 不垫数
  const emojihubchain = assembleEmojihubTrueChain(input.emojihub);
  const emojihubDoor: DoorOverview = {
    source: 'emojihub', door: 'official-open-api', endpoint: emojihubchain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: emojihubchain.catalogSha256, bytes: emojihubchain.sendJudgePack.catalog.bytes,
    totalResults: null,
    sampleCount: emojihubchain.sendJudgePack.catalog.sampleCount, entryKeys: emojihubchain.entryKeys,
    sendJudge: 'ready', baweiVerdict: emojihubchain.bawei.verdict, trueReadback: stageDone(emojihubchain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...emojihubchain.pendingItems,
      `totalResults=null:${emojihubchain.sendJudgePack.catalog.totalResultsScope},不垫数`],
  };
  // 第一百门 endoflife-python:真链总装 8/8 pass,totalResults=null 不垫数
  const endoflifechain = assembleEndoflifePythonTrueChain(input.endoflife);
  const endoflifeDoor: DoorOverview = {
    source: 'endoflife-python', door: 'official-open-api', endpoint: endoflifechain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: endoflifechain.catalogSha256, bytes: endoflifechain.sendJudgePack.catalog.bytes,
    totalResults: null,
    sampleCount: endoflifechain.sendJudgePack.catalog.sampleCount, entryKeys: endoflifechain.entryKeys,
    sendJudge: 'ready', baweiVerdict: endoflifechain.bawei.verdict, trueReadback: stageDone(endoflifechain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...endoflifechain.pendingItems,
      `totalResults=null:${endoflifechain.sendJudgePack.catalog.totalResultsScope},不垫数`],
  };
  // 第一百零一门 ensembl-species:真链总装 8/8 pass,totalResults 为注册表/清单口径
  const ensemblchain = assembleEnsemblTrueChain(input.ensembl);
  const ensemblDoor: DoorOverview = {
    source: 'ensembl-species', door: 'official-open-api', endpoint: ensemblchain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: ensemblchain.catalogSha256, bytes: ensemblchain.sendJudgePack.catalog.bytes,
    totalResults: ensemblchain.sendJudgePack.catalog.totalResults,
    sampleCount: ensemblchain.sendJudgePack.catalog.sampleCount, entryKeys: ensemblchain.entryKeys,
    sendJudge: 'ready', baweiVerdict: ensemblchain.bawei.verdict, trueReadback: stageDone(ensemblchain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...ensemblchain.pendingItems,
      `totalResults=${ensemblchain.sendJudgePack.catalog.totalResults} 为 ${ensemblchain.sendJudgePack.catalog.totalResultsScope}`],
  };
  // 第一百零二门 eol-search:真链总装 8/8 pass,queryScopedCount 查询口径,totalResults=null 不垫数
  const eolchain = assembleEolTrueChain(input.eol);
  const eolDoor: DoorOverview = {
    source: 'eol-search', door: 'official-open-api', endpoint: eolchain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: eolchain.catalogSha256, bytes: eolchain.sendJudgePack.catalog.bytes,
    totalResults: null, queryScopedCount: eolchain.sendJudgePack.catalog.totalResults,
    sampleCount: eolchain.sendJudgePack.catalog.sampleCount, entryKeys: eolchain.entryKeys,
    sendJudge: 'ready', baweiVerdict: eolchain.bawei.verdict, trueReadback: stageDone(eolchain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...eolchain.pendingItems,
      `queryScopedCount=${eolchain.sendJudgePack.catalog.totalResults} 为 ${eolchain.sendJudgePack.catalog.totalResultsScope},totalResults=null 不垫数`],
  };
  // 第一百零三门 eonet-events:真链总装 8/8 pass,totalResults=null 不垫数
  const eonetchain = assembleEonetTrueChain(input.eonet);
  const eonetDoor: DoorOverview = {
    source: 'eonet-events', door: 'official-open-api', endpoint: eonetchain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: eonetchain.catalogSha256, bytes: eonetchain.sendJudgePack.catalog.bytes,
    totalResults: null,
    sampleCount: eonetchain.sendJudgePack.catalog.sampleCount, entryKeys: eonetchain.entryKeys,
    sendJudge: 'ready', baweiVerdict: eonetchain.bawei.verdict, trueReadback: stageDone(eonetchain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...eonetchain.pendingItems,
      `totalResults=null:${eonetchain.sendJudgePack.catalog.totalResultsScope},不垫数`],
  };
  // 第一百零四门 exchangerate-rates:真链总装 8/8 pass,queryScopedCount 查询口径,totalResults=null 不垫数
  const exchangeratechain = assembleExchangerateRatesTrueChain(input.exchangerate);
  const exchangerateDoor: DoorOverview = {
    source: 'exchangerate-rates', door: 'official-open-api', endpoint: exchangeratechain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: exchangeratechain.catalogSha256, bytes: exchangeratechain.sendJudgePack.catalog.bytes,
    totalResults: null, queryScopedCount: exchangeratechain.sendJudgePack.catalog.totalResults,
    sampleCount: exchangeratechain.sendJudgePack.catalog.sampleCount, entryKeys: exchangeratechain.entryKeys,
    sendJudge: 'ready', baweiVerdict: exchangeratechain.bawei.verdict, trueReadback: stageDone(exchangeratechain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...exchangeratechain.pendingItems,
      `queryScopedCount=${exchangeratechain.sendJudgePack.catalog.totalResults} 为 ${exchangeratechain.sendJudgePack.catalog.totalResultsScope},totalResults=null 不垫数`],
  };
  // 第一百零五门 exoplanet-archive-ps:真链总装 8/8 pass,totalResults=null 不垫数
  const exoplanetchain = assembleExoplanetArchivePsTrueChain(input.exoplanet);
  const exoplanetDoor: DoorOverview = {
    source: 'exoplanet-archive-ps', door: 'official-open-api', endpoint: exoplanetchain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: exoplanetchain.catalogSha256, bytes: exoplanetchain.sendJudgePack.catalog.bytes,
    totalResults: null,
    sampleCount: exoplanetchain.sendJudgePack.catalog.sampleCount, entryKeys: exoplanetchain.entryKeys,
    sendJudge: 'ready', baweiVerdict: exoplanetchain.bawei.verdict, trueReadback: stageDone(exoplanetchain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...exoplanetchain.pendingItems,
      `totalResults=null:${exoplanetchain.sendJudgePack.catalog.totalResultsScope},不垫数`],
  };
  // 第一百零六门 fbi-wanted:真链总装 8/8 pass,totalResults 为注册表/清单口径
  const fbichain = assembleFbiWantedTrueChain(input.fbi);
  const fbiDoor: DoorOverview = {
    source: 'fbi-wanted', door: 'official-open-api', endpoint: fbichain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: fbichain.catalogSha256, bytes: fbichain.sendJudgePack.catalog.bytes,
    totalResults: fbichain.sendJudgePack.catalog.totalResults,
    sampleCount: fbichain.sendJudgePack.catalog.sampleCount, entryKeys: fbichain.entryKeys,
    sendJudge: 'ready', baweiVerdict: fbichain.bawei.verdict, trueReadback: stageDone(fbichain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...fbichain.pendingItems,
      `totalResults=${fbichain.sendJudgePack.catalog.totalResults} 为 ${fbichain.sendJudgePack.catalog.totalResultsScope}`],
  };
  // 第一百零七门 fdic-institutions:真链总装 8/8 pass,queryScopedCount 查询口径,totalResults=null 不垫数
  const fdicchain = assembleFdicTrueChain(input.fdic);
  const fdicDoor: DoorOverview = {
    source: 'fdic-institutions', door: 'official-open-api', endpoint: fdicchain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: fdicchain.catalogSha256, bytes: fdicchain.sendJudgePack.catalog.bytes,
    totalResults: null, queryScopedCount: fdicchain.sendJudgePack.catalog.totalResults,
    sampleCount: fdicchain.sendJudgePack.catalog.sampleCount, entryKeys: fdicchain.entryKeys.map(String),
    sendJudge: 'ready', baweiVerdict: fdicchain.bawei.verdict, trueReadback: stageDone(fdicchain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...fdicchain.pendingItems,
      `queryScopedCount=${fdicchain.sendJudgePack.catalog.totalResults} 为 ${fdicchain.sendJudgePack.catalog.totalResultsScope},totalResults=null 不垫数`],
  };
  // 第一百零八门 first-epss:真链总装 8/8 pass,totalResults 为注册表/清单口径
  const firstepsschain = assembleFirstEpssTrueChain(input.firstepss);
  const firstepssDoor: DoorOverview = {
    source: 'first-epss', door: 'official-open-api', endpoint: firstepsschain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: firstepsschain.catalogSha256, bytes: firstepsschain.sendJudgePack.catalog.bytes,
    totalResults: firstepsschain.sendJudgePack.catalog.totalResults,
    sampleCount: firstepsschain.sendJudgePack.catalog.sampleCount, entryKeys: firstepsschain.entryKeys,
    sendJudge: 'ready', baweiVerdict: firstepsschain.bawei.verdict, trueReadback: stageDone(firstepsschain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...firstepsschain.pendingItems,
      `totalResults=${firstepsschain.sendJudgePack.catalog.totalResults} 为 ${firstepsschain.sendJudgePack.catalog.totalResultsScope}`],
  };
  // 第一百零九门 flathub-popular-apps:真链总装 8/8 pass,totalResults 为注册表/清单口径
  const flathubchain = assembleFlathubPopularAppsTrueChain(input.flathub);
  const flathubDoor: DoorOverview = {
    source: 'flathub-popular-apps', door: 'official-open-api', endpoint: flathubchain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: flathubchain.catalogSha256, bytes: flathubchain.sendJudgePack.catalog.bytes,
    totalResults: flathubchain.sendJudgePack.catalog.totalResults,
    sampleCount: flathubchain.sendJudgePack.catalog.sampleCount, entryKeys: flathubchain.entryKeys,
    sendJudge: 'ready', baweiVerdict: flathubchain.bawei.verdict, trueReadback: stageDone(flathubchain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...flathubchain.pendingItems,
      `totalResults=${flathubchain.sendJudgePack.catalog.totalResults} 为 ${flathubchain.sendJudgePack.catalog.totalResultsScope}`],
  };
  // 第一百一十门 frankfurter-currencies:真链总装 8/8 pass,totalResults 为注册表/清单口径
  const frankfurterchain = assembleFrankfurterCurrenciesTrueChain(input.frankfurter);
  const frankfurterDoor: DoorOverview = {
    source: 'frankfurter-currencies', door: 'official-open-api', endpoint: frankfurterchain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: frankfurterchain.catalogSha256, bytes: frankfurterchain.sendJudgePack.catalog.bytes,
    totalResults: frankfurterchain.sendJudgePack.catalog.totalResults,
    sampleCount: frankfurterchain.sendJudgePack.catalog.sampleCount, entryKeys: frankfurterchain.entryKeys,
    sendJudge: 'ready', baweiVerdict: frankfurterchain.bawei.verdict, trueReadback: stageDone(frankfurterchain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...frankfurterchain.pendingItems,
      `totalResults=${frankfurterchain.sendJudgePack.catalog.totalResults} 为 ${frankfurterchain.sendJudgePack.catalog.totalResultsScope}`],
  };
  // 第一百一十一门 fruityvice-fruits:真链总装 8/8 pass,totalResults 为注册表/清单口径
  const fruityvicechain = assembleFruityviceFruitsTrueChain(input.fruityvice);
  const fruityviceDoor: DoorOverview = {
    source: 'fruityvice-fruits', door: 'official-open-api', endpoint: fruityvicechain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: fruityvicechain.catalogSha256, bytes: fruityvicechain.sendJudgePack.catalog.bytes,
    totalResults: fruityvicechain.sendJudgePack.catalog.totalResults,
    sampleCount: fruityvicechain.sendJudgePack.catalog.sampleCount, entryKeys: fruityvicechain.entryKeys,
    sendJudge: 'ready', baweiVerdict: fruityvicechain.bawei.verdict, trueReadback: stageDone(fruityvicechain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...fruityvicechain.pendingItems,
      `totalResults=${fruityvicechain.sendJudgePack.catalog.totalResults} 为 ${fruityvicechain.sendJudgePack.catalog.totalResultsScope}`],
  };
  // 第一百一十二门 genderize-name-gender:真链总装 8/8 pass,totalResults=null 不垫数
  const genderizechain = assembleGenderizeNameGenderTrueChain(input.genderize);
  const genderizeDoor: DoorOverview = {
    source: 'genderize-name-gender', door: 'official-open-api', endpoint: genderizechain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: genderizechain.catalogSha256, bytes: genderizechain.sendJudgePack.catalog.bytes,
    totalResults: null,
    sampleCount: genderizechain.sendJudgePack.catalog.sampleCount, entryKeys: genderizechain.entryKeys,
    sendJudge: 'ready', baweiVerdict: genderizechain.bawei.verdict, trueReadback: stageDone(genderizechain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...genderizechain.pendingItems,
      `totalResults=null:${genderizechain.sendJudgePack.catalog.totalResultsScope},不垫数`],
  };
  // 第一百一十三门 geonet-quakes:真链总装 8/8 pass,totalResults=null 不垫数
  const geonetchain = assembleGeonetQuakesTrueChain(input.geonet);
  const geonetDoor: DoorOverview = {
    source: 'geonet-quakes', door: 'official-open-api', endpoint: geonetchain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: geonetchain.catalogSha256, bytes: geonetchain.sendJudgePack.catalog.bytes,
    totalResults: null,
    sampleCount: geonetchain.sendJudgePack.catalog.sampleCount, entryKeys: geonetchain.entryKeys,
    sendJudge: 'ready', baweiVerdict: geonetchain.bawei.verdict, trueReadback: stageDone(geonetchain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...geonetchain.pendingItems,
      `totalResults=null:${geonetchain.sendJudgePack.catalog.totalResultsScope},不垫数`],
  };
  // 第一百一十四门 ghibli-films:真链总装 8/8 pass,totalResults=null 不垫数
  const ghiblichain = assembleGhibliFilmsTrueChain(input.ghibli);
  const ghibliDoor: DoorOverview = {
    source: 'ghibli-films', door: 'official-open-api', endpoint: ghiblichain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: ghiblichain.catalogSha256, bytes: ghiblichain.sendJudgePack.catalog.bytes,
    totalResults: null,
    sampleCount: ghiblichain.sendJudgePack.catalog.sampleCount, entryKeys: ghiblichain.entryKeys,
    sendJudge: 'ready', baweiVerdict: ghiblichain.bawei.verdict, trueReadback: stageDone(ghiblichain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...ghiblichain.pendingItems,
      `totalResults=null:${ghiblichain.sendJudgePack.catalog.totalResultsScope},不垫数`],
  };
  // 第一百一十五门 gitlab-projects:真链总装 8/8 pass,totalResults=null 不垫数
  const gitlabchain = assembleGitlabTrueChain(input.gitlab);
  const gitlabDoor: DoorOverview = {
    source: 'gitlab-projects', door: 'official-open-api', endpoint: gitlabchain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: gitlabchain.catalogSha256, bytes: gitlabchain.sendJudgePack.catalog.bytes,
    totalResults: null,
    sampleCount: gitlabchain.sendJudgePack.catalog.sampleCount, entryKeys: gitlabchain.entryKeys.map(String),
    sendJudge: 'ready', baweiVerdict: gitlabchain.bawei.verdict, trueReadback: stageDone(gitlabchain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...gitlabchain.pendingItems,
      `totalResults=null:${gitlabchain.sendJudgePack.catalog.totalResultsScope},不垫数`],
  };
  // 第一百一十六门 google-dns-resolve:真链总装 8/8 pass,totalResults=null 不垫数
  const googlednschain = assembleGoogleDnsResolveTrueChain(input.googledns);
  const googlednsDoor: DoorOverview = {
    source: 'google-dns-resolve', door: 'official-open-api', endpoint: googlednschain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: googlednschain.catalogSha256, bytes: googlednschain.sendJudgePack.catalog.bytes,
    totalResults: null,
    sampleCount: googlednschain.sendJudgePack.catalog.sampleCount, entryKeys: googlednschain.entryKeys,
    sendJudge: 'ready', baweiVerdict: googlednschain.bawei.verdict, trueReadback: stageDone(googlednschain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...googlednschain.pendingItems,
      `totalResults=null:${googlednschain.sendJudgePack.catalog.totalResultsScope},不垫数`],
  };
  // 第一百一十七门 gutendex-books:真链总装 8/8 pass,queryScopedCount 查询口径,totalResults=null 不垫数
  const gutendexchain = assembleGutendexTrueChain(input.gutendex);
  const gutendexDoor: DoorOverview = {
    source: 'gutendex-books', door: 'official-open-api', endpoint: gutendexchain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: gutendexchain.catalogSha256, bytes: gutendexchain.sendJudgePack.catalog.bytes,
    totalResults: null, queryScopedCount: gutendexchain.sendJudgePack.catalog.totalResults,
    sampleCount: gutendexchain.sendJudgePack.catalog.sampleCount, entryKeys: gutendexchain.entryKeys.map(String),
    sendJudge: 'ready', baweiVerdict: gutendexchain.bawei.verdict, trueReadback: stageDone(gutendexchain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...gutendexchain.pendingItems,
      `queryScopedCount=${gutendexchain.sendJudgePack.catalog.totalResults} 为 ${gutendexchain.sendJudgePack.catalog.totalResultsScope},totalResults=null 不垫数`],
  };
  // 第一百一十八门 gvp-volcanoes:真链总装 8/8 pass,totalResults 为注册表/清单口径
  const gvpchain = assembleGvpTrueChain(input.gvp);
  const gvpDoor: DoorOverview = {
    source: 'gvp-volcanoes', door: 'official-open-api', endpoint: gvpchain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: gvpchain.catalogSha256, bytes: gvpchain.sendJudgePack.catalog.bytes,
    totalResults: gvpchain.sendJudgePack.catalog.totalResults,
    sampleCount: gvpchain.sendJudgePack.catalog.sampleCount, entryKeys: gvpchain.entryKeys,
    sendJudge: 'ready', baweiVerdict: gvpchain.bawei.verdict, trueReadback: stageDone(gvpchain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...gvpchain.pendingItems,
      `totalResults=${gvpchain.sendJudgePack.catalog.totalResults} 为 ${gvpchain.sendJudgePack.catalog.totalResultsScope}`],
  };
  // 第一百一十九门 hal-search:真链总装 8/8 pass,queryScopedCount 查询口径,totalResults=null 不垫数
  const halchain = assembleHalTrueChain(input.hal);
  const halDoor: DoorOverview = {
    source: 'hal-search', door: 'official-open-api', endpoint: halchain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: halchain.catalogSha256, bytes: halchain.sendJudgePack.catalog.bytes,
    totalResults: null, queryScopedCount: halchain.sendJudgePack.catalog.totalResults,
    sampleCount: halchain.sendJudgePack.catalog.sampleCount, entryKeys: halchain.entryKeys,
    sendJudge: 'ready', baweiVerdict: halchain.bawei.verdict, trueReadback: stageDone(halchain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...halchain.pendingItems,
      `queryScopedCount=${halchain.sendJudgePack.catalog.totalResults} 为 ${halchain.sendJudgePack.catalog.totalResultsScope},totalResults=null 不垫数`],
  };
  // 第一百二十门 hex-packages:真链总装 8/8 pass,totalResults=null 不垫数
  const hexchain = assembleHexTrueChain(input.hex);
  const hexDoor: DoorOverview = {
    source: 'hex-packages', door: 'official-open-api', endpoint: hexchain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: hexchain.catalogSha256, bytes: hexchain.sendJudgePack.catalog.bytes,
    totalResults: null,
    sampleCount: hexchain.sendJudgePack.catalog.sampleCount, entryKeys: hexchain.entryKeys,
    sendJudge: 'ready', baweiVerdict: hexchain.bawei.verdict, trueReadback: stageDone(hexchain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...hexchain.pendingItems,
      `totalResults=null:${hexchain.sendJudgePack.catalog.totalResultsScope},不垫数`],
  };
  // 第一百二十一门 hgnc-symbol-search:真链总装 8/8 pass,queryScopedCount 查询口径,totalResults=null 不垫数
  const hgncchain = assembleHgncSymbolSearchTrueChain(input.hgnc);
  const hgncDoor: DoorOverview = {
    source: 'hgnc-symbol-search', door: 'official-open-api', endpoint: hgncchain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: hgncchain.catalogSha256, bytes: hgncchain.sendJudgePack.catalog.bytes,
    totalResults: null, queryScopedCount: hgncchain.sendJudgePack.catalog.totalResults,
    sampleCount: hgncchain.sendJudgePack.catalog.sampleCount, entryKeys: hgncchain.entryKeys,
    sendJudge: 'ready', baweiVerdict: hgncchain.bawei.verdict, trueReadback: stageDone(hgncchain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...hgncchain.pendingItems,
      `queryScopedCount=${hgncchain.sendJudgePack.catalog.totalResults} 为 ${hgncchain.sendJudgePack.catalog.totalResultsScope},totalResults=null 不垫数`],
  };
  // 第一百二十二门 hipolabs-universities:真链总装 8/8 pass,queryScopedCount 查询口径,totalResults=null 不垫数
  const hipolabschain = assembleHipolabsUniversitiesTrueChain(input.hipolabs);
  const hipolabsDoor: DoorOverview = {
    source: 'hipolabs-universities', door: 'official-open-api', endpoint: hipolabschain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: hipolabschain.catalogSha256, bytes: hipolabschain.sendJudgePack.catalog.bytes,
    totalResults: null, queryScopedCount: hipolabschain.sendJudgePack.catalog.totalResults,
    sampleCount: hipolabschain.sendJudgePack.catalog.sampleCount, entryKeys: hipolabschain.entryKeys,
    sendJudge: 'ready', baweiVerdict: hipolabschain.bawei.verdict, trueReadback: stageDone(hipolabschain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...hipolabschain.pendingItems,
      `queryScopedCount=${hipolabschain.sendJudgePack.catalog.totalResults} 为 ${hipolabschain.sendJudgePack.catalog.totalResultsScope},totalResults=null 不垫数`],
  };
  // 第一百二十三门 hko-rainfall:真链总装 8/8 pass,totalResults=null 不垫数
  const hkochain = assembleHkoRainfallTrueChain(input.hko);
  const hkoDoor: DoorOverview = {
    source: 'hko-rainfall', door: 'official-open-api', endpoint: hkochain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: hkochain.catalogSha256, bytes: hkochain.sendJudgePack.catalog.bytes,
    totalResults: null,
    sampleCount: hkochain.sendJudgePack.catalog.sampleCount, entryKeys: hkochain.entryKeys,
    sendJudge: 'ready', baweiVerdict: hkochain.bawei.verdict, trueReadback: stageDone(hkochain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...hkochain.pendingItems,
      `totalResults=null:${hkochain.sendJudgePack.catalog.totalResultsScope},不垫数`],
  };
  // 第一百二十四门 hn-algolia-search:真链总装 8/8 pass,queryScopedCount 查询口径,totalResults=null 不垫数
  const hnchain = assembleHnTrueChain(input.hn);
  const hnDoor: DoorOverview = {
    source: 'hn-algolia-search', door: 'official-open-api', endpoint: hnchain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: hnchain.catalogSha256, bytes: hnchain.sendJudgePack.catalog.bytes,
    totalResults: null, queryScopedCount: hnchain.sendJudgePack.catalog.totalResults,
    sampleCount: hnchain.sendJudgePack.catalog.sampleCount, entryKeys: hnchain.entryKeys,
    sendJudge: 'ready', baweiVerdict: hnchain.bawei.verdict, trueReadback: stageDone(hnchain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...hnchain.pendingItems,
      `queryScopedCount=${hnchain.sendJudgePack.catalog.totalResults} 为 ${hnchain.sendJudgePack.catalog.totalResultsScope},totalResults=null 不垫数`],
  };
  // 第一百二十五门 huggingface-models:真链总装 8/8 pass,totalResults=null 不垫数
  const huggingfacechain = assembleHuggingFaceTrueChain(input.huggingface);
  const huggingfaceDoor: DoorOverview = {
    source: 'huggingface-models', door: 'official-open-api', endpoint: huggingfacechain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: huggingfacechain.catalogSha256, bytes: huggingfacechain.sendJudgePack.catalog.bytes,
    totalResults: null,
    sampleCount: huggingfacechain.sendJudgePack.catalog.sampleCount, entryKeys: huggingfacechain.entryKeys,
    sendJudge: 'ready', baweiVerdict: huggingfacechain.bawei.verdict, trueReadback: stageDone(huggingfacechain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...huggingfacechain.pendingItems,
      `totalResults=null:${huggingfacechain.sendJudgePack.catalog.totalResultsScope},不垫数`],
  };
  // 第一百二十六门 ibge-estados:真链总装 8/8 pass,totalResults 为注册表/清单口径
  const ibgechain = assembleIbgeEstadosTrueChain(input.ibge);
  const ibgeDoor: DoorOverview = {
    source: 'ibge-estados', door: 'official-open-api', endpoint: ibgechain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: ibgechain.catalogSha256, bytes: ibgechain.sendJudgePack.catalog.bytes,
    totalResults: ibgechain.sendJudgePack.catalog.totalResults,
    sampleCount: ibgechain.sendJudgePack.catalog.sampleCount, entryKeys: ibgechain.entryKeys,
    sendJudge: 'ready', baweiVerdict: ibgechain.bawei.verdict, trueReadback: stageDone(ibgechain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...ibgechain.pendingItems,
      `totalResults=${ibgechain.sendJudgePack.catalog.totalResults} 为 ${ibgechain.sendJudgePack.catalog.totalResultsScope}`],
  };
  // 第一百二十七门 imf-indicators:真链总装 8/8 pass,totalResults=null 不垫数
  const imfchain = assembleImfIndicatorsTrueChain(input.imf);
  const imfDoor: DoorOverview = {
    source: 'imf-indicators', door: 'official-open-api', endpoint: imfchain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: imfchain.catalogSha256, bytes: imfchain.sendJudgePack.catalog.bytes,
    totalResults: null,
    sampleCount: imfchain.sendJudgePack.catalog.sampleCount, entryKeys: imfchain.entryKeys,
    sendJudge: 'ready', baweiVerdict: imfchain.bawei.verdict, trueReadback: stageDone(imfchain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...imfchain.pendingItems,
      `totalResults=null:${imfchain.sendJudgePack.catalog.totalResultsScope},不垫数`],
  };
  // 第一百二十八门 inspire-literature:真链总装 8/8 pass,queryScopedCount 查询口径,totalResults=null 不垫数
  const inspirechain = assembleInspireTrueChain(input.inspire);
  const inspireDoor: DoorOverview = {
    source: 'inspire-literature', door: 'official-open-api', endpoint: inspirechain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: inspirechain.catalogSha256, bytes: inspirechain.sendJudgePack.catalog.bytes,
    totalResults: null, queryScopedCount: inspirechain.sendJudgePack.catalog.totalResults,
    sampleCount: inspirechain.sendJudgePack.catalog.sampleCount, entryKeys: inspirechain.entryKeys,
    sendJudge: 'ready', baweiVerdict: inspirechain.bawei.verdict, trueReadback: stageDone(inspirechain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...inspirechain.pendingItems,
      `queryScopedCount=${inspirechain.sendJudgePack.catalog.totalResults} 为 ${inspirechain.sendJudgePack.catalog.totalResultsScope},totalResults=null 不垫数`],
  };
  // 第一百二十九门 itis-common-name-search:真链总装 8/8 pass,totalResults=null 不垫数
  const itischain = assembleItisCommonNameSearchTrueChain(input.itis);
  const itisDoor: DoorOverview = {
    source: 'itis-common-name-search', door: 'official-open-api', endpoint: itischain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: itischain.catalogSha256, bytes: itischain.sendJudgePack.catalog.bytes,
    totalResults: null,
    sampleCount: itischain.sendJudgePack.catalog.sampleCount, entryKeys: itischain.entryKeys,
    sendJudge: 'ready', baweiVerdict: itischain.bawei.verdict, trueReadback: stageDone(itischain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...itischain.pendingItems,
      `totalResults=null:${itischain.sendJudgePack.catalog.totalResultsScope},不垫数`],
  };
  // 第一百三十门 jma-forecast:真链总装 8/8 pass,totalResults=null 不垫数
  const jmachain = assembleJmaForecastTrueChain(input.jma);
  const jmaDoor: DoorOverview = {
    source: 'jma-forecast', door: 'official-open-api', endpoint: jmachain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: jmachain.catalogSha256, bytes: jmachain.sendJudgePack.catalog.bytes,
    totalResults: null,
    sampleCount: jmachain.sendJudgePack.catalog.sampleCount, entryKeys: jmachain.entryKeys,
    sendJudge: 'ready', baweiVerdict: jmachain.bawei.verdict, trueReadback: stageDone(jmachain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...jmachain.pendingItems,
      `totalResults=null:${jmachain.sendJudgePack.catalog.totalResultsScope},不垫数`],
  };
  // 第一百三十一门 jokeapi:真链总装 8/8 pass,totalResults=null 不垫数
  const jokeapichain = assembleJokeapiTrueChain(input.jokeapi);
  const jokeapiDoor: DoorOverview = {
    source: 'jokeapi', door: 'official-open-api', endpoint: jokeapichain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: jokeapichain.catalogSha256, bytes: jokeapichain.sendJudgePack.catalog.bytes,
    totalResults: null,
    sampleCount: jokeapichain.sendJudgePack.catalog.sampleCount, entryKeys: jokeapichain.entryKeys.map(String),
    sendJudge: 'ready', baweiVerdict: jokeapichain.bawei.verdict, trueReadback: stageDone(jokeapichain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...jokeapichain.pendingItems,
      `totalResults=null:${jokeapichain.sendJudgePack.catalog.totalResultsScope},不垫数`],
  };
  // 第一百三十二门 jolpica-f1-drivers:真链总装 8/8 pass,totalResults 为注册表/清单口径
  const jolpicachain = assembleJolpicaTrueChain(input.jolpica);
  const jolpicaDoor: DoorOverview = {
    source: 'jolpica-f1-drivers', door: 'official-open-api', endpoint: jolpicachain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: jolpicachain.catalogSha256, bytes: jolpicachain.sendJudgePack.catalog.bytes,
    totalResults: jolpicachain.sendJudgePack.catalog.totalResults,
    sampleCount: jolpicachain.sendJudgePack.catalog.sampleCount, entryKeys: jolpicachain.entryKeys,
    sendJudge: 'ready', baweiVerdict: jolpicachain.bawei.verdict, trueReadback: stageDone(jolpicachain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...jolpicachain.pendingItems,
      `totalResults=${jolpicachain.sendJudgePack.catalog.totalResults} 为 ${jolpicachain.sendJudgePack.catalog.totalResultsScope}`],
  };
  // 第一百三十三门 jpl-cad:真链总装 8/8 pass,queryScopedCount 查询口径,totalResults=null 不垫数
  const jplcadchain = assembleJplCadTrueChain(input.jplcad);
  const jplcadDoor: DoorOverview = {
    source: 'jpl-cad', door: 'official-open-api', endpoint: jplcadchain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: jplcadchain.catalogSha256, bytes: jplcadchain.sendJudgePack.catalog.bytes,
    totalResults: null, queryScopedCount: jplcadchain.sendJudgePack.catalog.totalResults,
    sampleCount: jplcadchain.sendJudgePack.catalog.sampleCount, entryKeys: jplcadchain.entryKeys,
    sendJudge: 'ready', baweiVerdict: jplcadchain.bawei.verdict, trueReadback: stageDone(jplcadchain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...jplcadchain.pendingItems,
      `queryScopedCount=${jplcadchain.sendJudgePack.catalog.totalResults} 为 ${jplcadchain.sendJudgePack.catalog.totalResultsScope},totalResults=null 不垫数`],
  };
  // 第一百三十四门 kegg-pathway-hsa:真链总装 8/8 pass,totalResults=null 不垫数
  const keggchain = assembleKeggPathwayHsaTrueChain(input.kegg);
  const keggDoor: DoorOverview = {
    source: 'kegg-pathway-hsa', door: 'official-open-api', endpoint: keggchain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: keggchain.catalogSha256, bytes: keggchain.sendJudgePack.catalog.bytes,
    totalResults: null,
    sampleCount: keggchain.sendJudgePack.catalog.sampleCount, entryKeys: keggchain.entryKeys,
    sendJudge: 'ready', baweiVerdict: keggchain.bawei.verdict, trueReadback: stageDone(keggchain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...keggchain.pendingItems,
      `totalResults=null:${keggchain.sendJudgePack.catalog.totalResultsScope},不垫数`],
  };
  // 第一百三十五门 kraken-ticker:真链总装 8/8 pass,totalResults=null 不垫数
  const krakenchain = assembleKrakenTickerTrueChain(input.kraken);
  const krakenDoor: DoorOverview = {
    source: 'kraken-ticker', door: 'official-open-api', endpoint: krakenchain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: krakenchain.catalogSha256, bytes: krakenchain.sendJudgePack.catalog.bytes,
    totalResults: null,
    sampleCount: krakenchain.sendJudgePack.catalog.sampleCount, entryKeys: krakenchain.entryKeys,
    sendJudge: 'ready', baweiVerdict: krakenchain.bawei.verdict, trueReadback: stageDone(krakenchain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...krakenchain.pendingItems,
      `totalResults=null:${krakenchain.sendJudgePack.catalog.totalResultsScope},不垫数`],
  };
  // 第一百三十六门 languagetool-languages:真链总装 8/8 pass,totalResults=null 不垫数
  const languagetoolchain = assembleLanguagetoolLanguagesTrueChain(input.languagetool);
  const languagetoolDoor: DoorOverview = {
    source: 'languagetool-languages', door: 'official-open-api', endpoint: languagetoolchain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: languagetoolchain.catalogSha256, bytes: languagetoolchain.sendJudgePack.catalog.bytes,
    totalResults: null,
    sampleCount: languagetoolchain.sendJudgePack.catalog.sampleCount, entryKeys: languagetoolchain.entryKeys,
    sendJudge: 'ready', baweiVerdict: languagetoolchain.bawei.verdict, trueReadback: stageDone(languagetoolchain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...languagetoolchain.pendingItems,
      `totalResults=null:${languagetoolchain.sendJudgePack.catalog.totalResultsScope},不垫数`],
  };
  // 第一百三十七门 launchlibrary-upcoming:真链总装 8/8 pass,totalResults 为注册表/清单口径
  const launchlibrarychain = assembleLaunchLibraryTrueChain(input.launchlibrary);
  const launchlibraryDoor: DoorOverview = {
    source: 'launchlibrary-upcoming', door: 'official-open-api', endpoint: launchlibrarychain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: launchlibrarychain.catalogSha256, bytes: launchlibrarychain.sendJudgePack.catalog.bytes,
    totalResults: launchlibrarychain.sendJudgePack.catalog.totalResults,
    sampleCount: launchlibrarychain.sendJudgePack.catalog.sampleCount, entryKeys: launchlibrarychain.entryKeys,
    sendJudge: 'ready', baweiVerdict: launchlibrarychain.bawei.verdict, trueReadback: stageDone(launchlibrarychain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...launchlibrarychain.pendingItems,
      `totalResults=${launchlibrarychain.sendJudgePack.catalog.totalResults} 为 ${launchlibrarychain.sendJudgePack.catalog.totalResultsScope}`],
  };
  // 第一百三十八门 lichess-leaderboard:真链总装 8/8 pass,totalResults=null 不垫数
  const lichesschain = assembleLichessLeaderboardTrueChain(input.lichess);
  const lichessDoor: DoorOverview = {
    source: 'lichess-leaderboard', door: 'official-open-api', endpoint: lichesschain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: lichesschain.catalogSha256, bytes: lichesschain.sendJudgePack.catalog.bytes,
    totalResults: null,
    sampleCount: lichesschain.sendJudgePack.catalog.sampleCount, entryKeys: lichesschain.entryKeys,
    sendJudge: 'ready', baweiVerdict: lichesschain.bawei.verdict, trueReadback: stageDone(lichesschain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...lichesschain.pendingItems,
      `totalResults=null:${lichesschain.sendJudgePack.catalog.totalResultsScope},不垫数`],
  };
  // 第一百三十九门 mangadex-manga:真链总装 8/8 pass,totalResults 为注册表/清单口径
  const mangadexchain = assembleMangaDexMangaTrueChain(input.mangadex);
  const mangadexDoor: DoorOverview = {
    source: 'mangadex-manga', door: 'official-open-api', endpoint: mangadexchain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: mangadexchain.catalogSha256, bytes: mangadexchain.sendJudgePack.catalog.bytes,
    totalResults: mangadexchain.sendJudgePack.catalog.totalResults,
    sampleCount: mangadexchain.sendJudgePack.catalog.sampleCount, entryKeys: mangadexchain.entryKeys,
    sendJudge: 'ready', baweiVerdict: mangadexchain.bawei.verdict, trueReadback: stageDone(mangadexchain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...mangadexchain.pendingItems,
      `totalResults=${mangadexchain.sendJudgePack.catalog.totalResults} 为 ${mangadexchain.sendJudgePack.catalog.totalResultsScope}`],
  };
  // 第一百四十门 maven-search:真链总装 8/8 pass,queryScopedCount 查询口径,totalResults=null 不垫数
  const mavenchain = assembleMavenSearchTrueChain(input.maven);
  const mavenDoor: DoorOverview = {
    source: 'maven-search', door: 'official-open-api', endpoint: mavenchain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: mavenchain.catalogSha256, bytes: mavenchain.sendJudgePack.catalog.bytes,
    totalResults: null, queryScopedCount: mavenchain.sendJudgePack.catalog.totalResults,
    sampleCount: mavenchain.sendJudgePack.catalog.sampleCount, entryKeys: mavenchain.entryKeys,
    sendJudge: 'ready', baweiVerdict: mavenchain.bawei.verdict, trueReadback: stageDone(mavenchain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...mavenchain.pendingItems,
      `queryScopedCount=${mavenchain.sendJudgePack.catalog.totalResults} 为 ${mavenchain.sendJudgePack.catalog.totalResultsScope},totalResults=null 不垫数`],
  };
  // 第一百四十一门 mempool-mining-pools:真链总装 8/8 pass,totalResults=null 不垫数
  const mempoolchain = assembleMempoolMiningPoolsTrueChain(input.mempool);
  const mempoolDoor: DoorOverview = {
    source: 'mempool-mining-pools', door: 'official-open-api', endpoint: mempoolchain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: mempoolchain.catalogSha256, bytes: mempoolchain.sendJudgePack.catalog.bytes,
    totalResults: null,
    sampleCount: mempoolchain.sendJudgePack.catalog.sampleCount, entryKeys: mempoolchain.entryKeys,
    sendJudge: 'ready', baweiVerdict: mempoolchain.bawei.verdict, trueReadback: stageDone(mempoolchain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...mempoolchain.pendingItems,
      `totalResults=null:${mempoolchain.sendJudgePack.catalog.totalResultsScope},不垫数`],
  };
  // 第一百四十二门 mesh-descriptor:真链总装 8/8 pass,totalResults=null 不垫数
  const meshchain = assembleMeshDescriptorTrueChain(input.mesh);
  const meshDoor: DoorOverview = {
    source: 'mesh-descriptor', door: 'official-open-api', endpoint: meshchain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: meshchain.catalogSha256, bytes: meshchain.sendJudgePack.catalog.bytes,
    totalResults: null,
    sampleCount: meshchain.sendJudgePack.catalog.sampleCount, entryKeys: meshchain.entryKeys,
    sendJudge: 'ready', baweiVerdict: meshchain.bawei.verdict, trueReadback: stageDone(meshchain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...meshchain.pendingItems,
      `totalResults=null:${meshchain.sendJudgePack.catalog.totalResultsScope},不垫数`],
  };
  // 第一百四十三门 met-departments:真链总装 8/8 pass,totalResults 为注册表/清单口径
  const metdepartmentschain = assembleMetDepartmentsTrueChain(input.metdepartments);
  const metdepartmentsDoor: DoorOverview = {
    source: 'met-departments', door: 'official-open-api', endpoint: metdepartmentschain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: metdepartmentschain.catalogSha256, bytes: metdepartmentschain.sendJudgePack.catalog.bytes,
    totalResults: metdepartmentschain.sendJudgePack.catalog.totalResults,
    sampleCount: metdepartmentschain.sendJudgePack.catalog.sampleCount, entryKeys: metdepartmentschain.entryKeys,
    sendJudge: 'ready', baweiVerdict: metdepartmentschain.bawei.verdict, trueReadback: stageDone(metdepartmentschain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...metdepartmentschain.pendingItems,
      `totalResults=${metdepartmentschain.sendJudgePack.catalog.totalResults} 为 ${metdepartmentschain.sendJudgePack.catalog.totalResultsScope}`],
  };
  // 第一百四十四门 metacpan-releases:真链总装 8/8 pass,queryScopedCount 查询口径,totalResults=null 不垫数
  const metacpanchain = assembleMetacpanTrueChain(input.metacpan);
  const metacpanDoor: DoorOverview = {
    source: 'metacpan-releases', door: 'official-open-api', endpoint: metacpanchain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: metacpanchain.catalogSha256, bytes: metacpanchain.sendJudgePack.catalog.bytes,
    totalResults: null, queryScopedCount: metacpanchain.sendJudgePack.catalog.totalResults,
    sampleCount: metacpanchain.sendJudgePack.catalog.sampleCount, entryKeys: metacpanchain.entryKeys,
    sendJudge: 'ready', baweiVerdict: metacpanchain.bawei.verdict, trueReadback: stageDone(metacpanchain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...metacpanchain.pendingItems,
      `queryScopedCount=${metacpanchain.sendJudgePack.catalog.totalResults} 为 ${metacpanchain.sendJudgePack.catalog.totalResultsScope},totalResults=null 不垫数`],
  };
  // 第一百四十五门 metmuseum-collection-search:真链总装 8/8 pass,queryScopedCount 查询口径,totalResults=null 不垫数
  const metmuseumchain = assembleMetmuseumCollectionSearchTrueChain(input.metmuseum);
  const metmuseumDoor: DoorOverview = {
    source: 'metmuseum-collection-search', door: 'official-open-api', endpoint: metmuseumchain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: metmuseumchain.catalogSha256, bytes: metmuseumchain.sendJudgePack.catalog.bytes,
    totalResults: null, queryScopedCount: metmuseumchain.sendJudgePack.catalog.totalResults,
    sampleCount: metmuseumchain.sendJudgePack.catalog.sampleCount, entryKeys: metmuseumchain.entryKeys,
    sendJudge: 'ready', baweiVerdict: metmuseumchain.bawei.verdict, trueReadback: stageDone(metmuseumchain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...metmuseumchain.pendingItems,
      `queryScopedCount=${metmuseumchain.sendJudgePack.catalog.totalResults} 为 ${metmuseumchain.sendJudgePack.catalog.totalResultsScope},totalResults=null 不垫数`],
  };
  // 第一百四十六门 mozilla-addons-search:真链总装 8/8 pass,queryScopedCount 查询口径,totalResults=null 不垫数
  const mozillachain = assembleMozillaAddonsSearchTrueChain(input.mozilla);
  const mozillaDoor: DoorOverview = {
    source: 'mozilla-addons-search', door: 'official-open-api', endpoint: mozillachain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: mozillachain.catalogSha256, bytes: mozillachain.sendJudgePack.catalog.bytes,
    totalResults: null, queryScopedCount: mozillachain.sendJudgePack.catalog.totalResults,
    sampleCount: mozillachain.sendJudgePack.catalog.sampleCount, entryKeys: mozillachain.entryKeys.map(String),
    sendJudge: 'ready', baweiVerdict: mozillachain.bawei.verdict, trueReadback: stageDone(mozillachain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...mozillachain.pendingItems,
      `queryScopedCount=${mozillachain.sendJudgePack.catalog.totalResults} 为 ${mozillachain.sendJudgePack.catalog.totalResultsScope},totalResults=null 不垫数`],
  };
  // 第一百四十七门 musicbrainz-artists:真链总装 8/8 pass,queryScopedCount 查询口径,totalResults=null 不垫数
  const musicbrainzchain = assembleMusicBrainzArtistsTrueChain(input.musicbrainz);
  const musicbrainzDoor: DoorOverview = {
    source: 'musicbrainz-artists', door: 'official-open-api', endpoint: musicbrainzchain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: musicbrainzchain.catalogSha256, bytes: musicbrainzchain.sendJudgePack.catalog.bytes,
    totalResults: null, queryScopedCount: musicbrainzchain.sendJudgePack.catalog.totalResults,
    sampleCount: musicbrainzchain.sendJudgePack.catalog.sampleCount, entryKeys: musicbrainzchain.entryKeys,
    sendJudge: 'ready', baweiVerdict: musicbrainzchain.bawei.verdict, trueReadback: stageDone(musicbrainzchain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...musicbrainzchain.pendingItems,
      `queryScopedCount=${musicbrainzchain.sendJudgePack.catalog.totalResults} 为 ${musicbrainzchain.sendJudgePack.catalog.totalResultsScope},totalResults=null 不垫数`],
  };
  // 第一百四十八门 nager-holidays:真链总装 8/8 pass,queryScopedCount 查询口径,totalResults=null 不垫数
  const nagerchain = assembleNagerHolidaysTrueChain(input.nager);
  const nagerDoor: DoorOverview = {
    source: 'nager-holidays', door: 'official-open-api', endpoint: nagerchain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: nagerchain.catalogSha256, bytes: nagerchain.sendJudgePack.catalog.bytes,
    totalResults: null, queryScopedCount: nagerchain.sendJudgePack.catalog.totalResults,
    sampleCount: nagerchain.sendJudgePack.catalog.sampleCount, entryKeys: nagerchain.entryKeys,
    sendJudge: 'ready', baweiVerdict: nagerchain.bawei.verdict, trueReadback: stageDone(nagerchain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...nagerchain.pendingItems,
      `queryScopedCount=${nagerchain.sendJudgePack.catalog.totalResults} 为 ${nagerchain.sendJudgePack.catalog.totalResultsScope},totalResults=null 不垫数`],
  };
  // 第一百四十九门 nationalize-name:真链总装 8/8 pass,totalResults=null 不垫数
  const nationalizechain = assembleNationalizeNameTrueChain(input.nationalize);
  const nationalizeDoor: DoorOverview = {
    source: 'nationalize-name', door: 'official-open-api', endpoint: nationalizechain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: nationalizechain.catalogSha256, bytes: nationalizechain.sendJudgePack.catalog.bytes,
    totalResults: null,
    sampleCount: nationalizechain.sendJudgePack.catalog.sampleCount, entryKeys: nationalizechain.entryKeys,
    sendJudge: 'ready', baweiVerdict: nationalizechain.bawei.verdict, trueReadback: stageDone(nationalizechain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...nationalizechain.pendingItems,
      `totalResults=null:${nationalizechain.sendJudgePack.catalog.totalResultsScope},不垫数`],
  };
  // 第一百五十门 nbp-rates:真链总装 8/8 pass,totalResults=null 不垫数
  const nbpchain = assembleNbpRatesTrueChain(input.nbp);
  const nbpDoor: DoorOverview = {
    source: 'nbp-rates', door: 'official-open-api', endpoint: nbpchain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: nbpchain.catalogSha256, bytes: nbpchain.sendJudgePack.catalog.bytes,
    totalResults: null,
    sampleCount: nbpchain.sendJudgePack.catalog.sampleCount, entryKeys: nbpchain.entryKeys,
    sendJudge: 'ready', baweiVerdict: nbpchain.bawei.verdict, trueReadback: stageDone(nbpchain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...nbpchain.pendingItems,
      `totalResults=null:${nbpchain.sendJudgePack.catalog.totalResultsScope},不垫数`],
  };
  // 第一百五十一门 ncbi-einfo:真链总装 8/8 pass,totalResults=null 不垫数
  const ncbichain = assembleNcbiEinfoTrueChain(input.ncbi);
  const ncbiDoor: DoorOverview = {
    source: 'ncbi-einfo', door: 'official-open-api', endpoint: ncbichain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: ncbichain.catalogSha256, bytes: ncbichain.sendJudgePack.catalog.bytes,
    totalResults: null,
    sampleCount: ncbichain.sendJudgePack.catalog.sampleCount, entryKeys: ncbichain.entryKeys,
    sendJudge: 'ready', baweiVerdict: ncbichain.bawei.verdict, trueReadback: stageDone(ncbichain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...ncbichain.pendingItems,
      `totalResults=null:${ncbichain.sendJudgePack.catalog.totalResultsScope},不垫数`],
  };
  // 第一百五十二门 nhl-standings:真链总装 8/8 pass,totalResults=null 不垫数
  const nhlchain = assembleNhlStandingsTrueChain(input.nhl);
  const nhlDoor: DoorOverview = {
    source: 'nhl-standings', door: 'official-open-api', endpoint: nhlchain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: nhlchain.catalogSha256, bytes: nhlchain.sendJudgePack.catalog.bytes,
    totalResults: null,
    sampleCount: nhlchain.sendJudgePack.catalog.sampleCount, entryKeys: nhlchain.entryKeys,
    sendJudge: 'ready', baweiVerdict: nhlchain.bawei.verdict, trueReadback: stageDone(nhlchain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...nhlchain.pendingItems,
      `totalResults=null:${nhlchain.sendJudgePack.catalog.totalResultsScope},不垫数`],
  };
  // 第一百五十三门 nobel-prizes:真链总装 8/8 pass,totalResults 为注册表/清单口径
  const nobelchain = assembleNobelPrizesTrueChain(input.nobel);
  const nobelDoor: DoorOverview = {
    source: 'nobel-prizes', door: 'official-open-api', endpoint: nobelchain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: nobelchain.catalogSha256, bytes: nobelchain.sendJudgePack.catalog.bytes,
    totalResults: nobelchain.sendJudgePack.catalog.totalResults,
    sampleCount: nobelchain.sendJudgePack.catalog.sampleCount, entryKeys: nobelchain.entryKeys,
    sendJudge: 'ready', baweiVerdict: nobelchain.bawei.verdict, trueReadback: stageDone(nobelchain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...nobelchain.pendingItems,
      `totalResults=${nobelchain.sendJudgePack.catalog.totalResults} 为 ${nobelchain.sendJudgePack.catalog.totalResultsScope}`],
  };
  // 第一百五十四门 nodejs-dist:真链总装 8/8 pass,totalResults=null 不垫数
  const nodejschain = assembleNodejsDistTrueChain(input.nodejs);
  const nodejsDoor: DoorOverview = {
    source: 'nodejs-dist', door: 'official-open-api', endpoint: nodejschain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: nodejschain.catalogSha256, bytes: nodejschain.sendJudgePack.catalog.bytes,
    totalResults: null,
    sampleCount: nodejschain.sendJudgePack.catalog.sampleCount, entryKeys: nodejschain.entryKeys,
    sendJudge: 'ready', baweiVerdict: nodejschain.bawei.verdict, trueReadback: stageDone(nodejschain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...nodejschain.pendingItems,
      `totalResults=null:${nodejschain.sendJudgePack.catalog.totalResultsScope},不垫数`],
  };
  // 第一百五十五门 nsf-awards:真链总装 8/8 pass,queryScopedCount 查询口径,totalResults=null 不垫数
  const nsfchain = assembleNsfAwardsTrueChain(input.nsf);
  const nsfDoor: DoorOverview = {
    source: 'nsf-awards', door: 'official-open-api', endpoint: nsfchain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: nsfchain.catalogSha256, bytes: nsfchain.sendJudgePack.catalog.bytes,
    totalResults: null, queryScopedCount: nsfchain.sendJudgePack.catalog.totalResults,
    sampleCount: nsfchain.sendJudgePack.catalog.sampleCount, entryKeys: nsfchain.entryKeys,
    sendJudge: 'ready', baweiVerdict: nsfchain.bawei.verdict, trueReadback: stageDone(nsfchain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...nsfchain.pendingItems,
      `queryScopedCount=${nsfchain.sendJudgePack.catalog.totalResults} 为 ${nsfchain.sendJudgePack.catalog.totalResultsScope},totalResults=null 不垫数`],
  };
  // 第一百五十六门 nuget-search:真链总装 8/8 pass,queryScopedCount 查询口径,totalResults=null 不垫数
  const nugetchain = assembleNugetSearchTrueChain(input.nuget);
  const nugetDoor: DoorOverview = {
    source: 'nuget-search', door: 'official-open-api', endpoint: nugetchain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: nugetchain.catalogSha256, bytes: nugetchain.sendJudgePack.catalog.bytes,
    totalResults: null, queryScopedCount: nugetchain.sendJudgePack.catalog.totalResults,
    sampleCount: nugetchain.sendJudgePack.catalog.sampleCount, entryKeys: nugetchain.entryKeys,
    sendJudge: 'ready', baweiVerdict: nugetchain.bawei.verdict, trueReadback: stageDone(nugetchain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...nugetchain.pendingItems,
      `queryScopedCount=${nugetchain.sendJudgePack.catalog.totalResults} 为 ${nugetchain.sendJudgePack.catalog.totalResultsScope},totalResults=null 不垫数`],
  };
  // 第一百五十七门 nyc311-requests:真链总装 8/8 pass,totalResults=null 不垫数
  const nyc311chain = assembleNyc311TrueChain(input.nyc311);
  const nyc311Door: DoorOverview = {
    source: 'nyc311-requests', door: 'official-open-api', endpoint: nyc311chain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: nyc311chain.catalogSha256, bytes: nyc311chain.sendJudgePack.catalog.bytes,
    totalResults: null,
    sampleCount: nyc311chain.sendJudgePack.catalog.sampleCount, entryKeys: nyc311chain.entryKeys,
    sendJudge: 'ready', baweiVerdict: nyc311chain.bawei.verdict, trueReadback: stageDone(nyc311chain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...nyc311chain.pendingItems,
      `totalResults=null:${nyc311chain.sendJudgePack.catalog.totalResultsScope},不垫数`],
  };
  // 第一百五十八门 nyfed-ref-rates:真链总装 8/8 pass,totalResults 为注册表/清单口径
  const nyfedchain = assembleNyfedRefRatesTrueChain(input.nyfed);
  const nyfedDoor: DoorOverview = {
    source: 'nyfed-ref-rates', door: 'official-open-api', endpoint: nyfedchain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: nyfedchain.catalogSha256, bytes: nyfedchain.sendJudgePack.catalog.bytes,
    totalResults: nyfedchain.sendJudgePack.catalog.totalResults,
    sampleCount: nyfedchain.sendJudgePack.catalog.sampleCount, entryKeys: nyfedchain.entryKeys,
    sendJudge: 'ready', baweiVerdict: nyfedchain.bawei.verdict, trueReadback: stageDone(nyfedchain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...nyfedchain.pendingItems,
      `totalResults=${nyfedchain.sendJudgePack.catalog.totalResults} 为 ${nyfedchain.sendJudgePack.catalog.totalResultsScope}`],
  };
  // 第一百五十九门 obis-occurrence:真链总装 8/8 pass,queryScopedCount 查询口径,totalResults=null 不垫数
  const obischain = assembleObisTrueChain(input.obis);
  const obisDoor: DoorOverview = {
    source: 'obis-occurrence', door: 'official-open-api', endpoint: obischain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: obischain.catalogSha256, bytes: obischain.sendJudgePack.catalog.bytes,
    totalResults: null, queryScopedCount: obischain.sendJudgePack.catalog.totalResults,
    sampleCount: obischain.sendJudgePack.catalog.sampleCount, entryKeys: obischain.entryKeys,
    sendJudge: 'ready', baweiVerdict: obischain.bawei.verdict, trueReadback: stageDone(obischain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...obischain.pendingItems,
      `queryScopedCount=${obischain.sendJudgePack.catalog.totalResults} 为 ${obischain.sendJudgePack.catalog.totalResultsScope},totalResults=null 不垫数`],
  };
  // 第一百六十门 ons-datasets:真链总装 8/8 pass,totalResults 为注册表/清单口径
  const onschain = assembleOnsTrueChain(input.ons);
  const onsDoor: DoorOverview = {
    source: 'ons-datasets', door: 'official-open-api', endpoint: onschain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: onschain.catalogSha256, bytes: onschain.sendJudgePack.catalog.bytes,
    totalResults: onschain.sendJudgePack.catalog.totalResults,
    sampleCount: onschain.sendJudgePack.catalog.sampleCount, entryKeys: onschain.entryKeys,
    sendJudge: 'ready', baweiVerdict: onschain.bawei.verdict, trueReadback: stageDone(onschain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...onschain.pendingItems,
      `totalResults=${onschain.sendJudgePack.catalog.totalResults} 为 ${onschain.sendJudgePack.catalog.totalResultsScope}`],
  };
  // 第一百六十一门 openaire-publications:真链总装 8/8 pass,queryScopedCount 查询口径,totalResults=null 不垫数
  const openairechain = assembleOpenaireTrueChain(input.openaire);
  const openaireDoor: DoorOverview = {
    source: 'openaire-publications', door: 'official-open-api', endpoint: openairechain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: openairechain.catalogSha256, bytes: openairechain.sendJudgePack.catalog.bytes,
    totalResults: null, queryScopedCount: openairechain.sendJudgePack.catalog.totalResults,
    sampleCount: openairechain.sendJudgePack.catalog.sampleCount, entryKeys: openairechain.entryKeys,
    sendJudge: 'ready', baweiVerdict: openairechain.bawei.verdict, trueReadback: stageDone(openairechain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...openairechain.pendingItems,
      `queryScopedCount=${openairechain.sendJudgePack.catalog.totalResults} 为 ${openairechain.sendJudgePack.catalog.totalResultsScope},totalResults=null 不垫数`],
  };
  // 第一百六十二门 openalex-works:真链总装 8/8 pass,totalResults 为注册表/清单口径
  const openalexchain = assembleOpenalexWorksTrueChain(input.openalex);
  const openalexDoor: DoorOverview = {
    source: 'openalex-works', door: 'official-open-api', endpoint: openalexchain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: openalexchain.catalogSha256, bytes: openalexchain.sendJudgePack.catalog.bytes,
    totalResults: openalexchain.sendJudgePack.catalog.totalResults,
    sampleCount: openalexchain.sendJudgePack.catalog.sampleCount, entryKeys: openalexchain.entryKeys,
    sendJudge: 'ready', baweiVerdict: openalexchain.bawei.verdict, trueReadback: stageDone(openalexchain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...openalexchain.pendingItems,
      `totalResults=${openalexchain.sendJudgePack.catalog.totalResults} 为 ${openalexchain.sendJudgePack.catalog.totalResultsScope}`],
  };
  // 第一百六十三门 opendota-heroes:真链总装 8/8 pass,totalResults 为注册表/清单口径
  const opendotachain = assembleOpendotaHeroesTrueChain(input.opendota);
  const opendotaDoor: DoorOverview = {
    source: 'opendota-heroes', door: 'official-open-api', endpoint: opendotachain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: opendotachain.catalogSha256, bytes: opendotachain.sendJudgePack.catalog.bytes,
    totalResults: opendotachain.sendJudgePack.catalog.totalResults,
    sampleCount: opendotachain.sendJudgePack.catalog.sampleCount, entryKeys: opendotachain.entryKeys.map(String),
    sendJudge: 'ready', baweiVerdict: opendotachain.bawei.verdict, trueReadback: stageDone(opendotachain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...opendotachain.pendingItems,
      `totalResults=${opendotachain.sendJudgePack.catalog.totalResults} 为 ${opendotachain.sendJudgePack.catalog.totalResultsScope}`],
  };
  // 第一百六十四门 openligadb-leagues:真链总装 8/8 pass,totalResults 为注册表/清单口径
  const openligadbchain = assembleOpenligadbLeaguesTrueChain(input.openligadb);
  const openligadbDoor: DoorOverview = {
    source: 'openligadb-leagues', door: 'official-open-api', endpoint: openligadbchain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: openligadbchain.catalogSha256, bytes: openligadbchain.sendJudgePack.catalog.bytes,
    totalResults: openligadbchain.sendJudgePack.catalog.totalResults,
    sampleCount: openligadbchain.sendJudgePack.catalog.sampleCount, entryKeys: openligadbchain.entryKeys.map(String),
    sendJudge: 'ready', baweiVerdict: openligadbchain.bawei.verdict, trueReadback: stageDone(openligadbchain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...openligadbchain.pendingItems,
      `totalResults=${openligadbchain.sendJudgePack.catalog.totalResults} 为 ${openligadbchain.sendJudgePack.catalog.totalResultsScope}`],
  };
  // 第一百六十五门 openmeteo-geocoding:真链总装 8/8 pass,totalResults=null 不垫数
  const openmeteochain = assembleOpenMeteoGeocodingTrueChain(input.openmeteo);
  const openmeteoDoor: DoorOverview = {
    source: 'openmeteo-geocoding', door: 'official-open-api', endpoint: openmeteochain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: openmeteochain.catalogSha256, bytes: openmeteochain.sendJudgePack.catalog.bytes,
    totalResults: null,
    sampleCount: openmeteochain.sendJudgePack.catalog.sampleCount, entryKeys: openmeteochain.entryKeys.map(String),
    sendJudge: 'ready', baweiVerdict: openmeteochain.bawei.verdict, trueReadback: stageDone(openmeteochain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...openmeteochain.pendingItems,
      `totalResults=null:${openmeteochain.sendJudgePack.catalog.totalResultsScope},不垫数`],
  };
  // 第一百六十六门 opensensemap-boxes:真链总装 8/8 pass,totalResults=null 不垫数
  const opensensemapchain = assembleOpensensemapBoxesTrueChain(input.opensensemap);
  const opensensemapDoor: DoorOverview = {
    source: 'opensensemap-boxes', door: 'official-open-api', endpoint: opensensemapchain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: opensensemapchain.catalogSha256, bytes: opensensemapchain.sendJudgePack.catalog.bytes,
    totalResults: null,
    sampleCount: opensensemapchain.sendJudgePack.catalog.sampleCount, entryKeys: opensensemapchain.entryKeys,
    sendJudge: 'ready', baweiVerdict: opensensemapchain.bawei.verdict, trueReadback: stageDone(opensensemapchain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...opensensemapchain.pendingItems,
      `totalResults=null:${opensensemapchain.sendJudgePack.catalog.totalResultsScope},不垫数`],
  };
  // 第一百六十七门 opensky-states:真链总装 8/8 pass,queryScopedCount 查询口径,totalResults=null 不垫数
  const openskychain = assembleOpenskyStatesTrueChain(input.opensky);
  const openskyDoor: DoorOverview = {
    source: 'opensky-states', door: 'official-open-api', endpoint: openskychain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: openskychain.catalogSha256, bytes: openskychain.sendJudgePack.catalog.bytes,
    totalResults: null, queryScopedCount: openskychain.sendJudgePack.catalog.totalResults,
    sampleCount: openskychain.sendJudgePack.catalog.sampleCount, entryKeys: openskychain.entryKeys,
    sendJudge: 'ready', baweiVerdict: openskychain.bawei.verdict, trueReadback: stageDone(openskychain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...openskychain.pendingItems,
      `queryScopedCount=${openskychain.sendJudgePack.catalog.totalResults} 为 ${openskychain.sendJudgePack.catalog.totalResultsScope},totalResults=null 不垫数`],
  };
  // 第一百六十八门 opentdb-counts:真链总装 8/8 pass,totalResults 为注册表/清单口径
  const opentdbchain = assembleOpenTdbCountsTrueChain(input.opentdb);
  const opentdbDoor: DoorOverview = {
    source: 'opentdb-counts', door: 'official-open-api', endpoint: opentdbchain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: opentdbchain.catalogSha256, bytes: opentdbchain.sendJudgePack.catalog.bytes,
    totalResults: opentdbchain.sendJudgePack.catalog.totalResults,
    sampleCount: opentdbchain.sendJudgePack.catalog.sampleCount, entryKeys: opentdbchain.entryKeys,
    sendJudge: 'ready', baweiVerdict: opentdbchain.bawei.verdict, trueReadback: stageDone(opentdbchain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...opentdbchain.pendingItems,
      `totalResults=${opentdbchain.sendJudgePack.catalog.totalResults} 为 ${opentdbchain.sendJudgePack.catalog.totalResultsScope}`],
  };
  // 第一百六十九门 opentopodata-srtm90m-elevation:真链总装 8/8 pass,queryScopedCount 查询口径,totalResults=null 不垫数
  const opentopodatachain = assembleOpentopodataSrtm90mElevationTrueChain(input.opentopodata);
  const opentopodataDoor: DoorOverview = {
    source: 'opentopodata-srtm90m-elevation', door: 'official-open-api', endpoint: opentopodatachain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: opentopodatachain.catalogSha256, bytes: opentopodatachain.sendJudgePack.catalog.bytes,
    totalResults: null, queryScopedCount: opentopodatachain.sendJudgePack.catalog.totalResults,
    sampleCount: opentopodatachain.sendJudgePack.catalog.sampleCount, entryKeys: opentopodatachain.entryKeys,
    sendJudge: 'ready', baweiVerdict: opentopodatachain.bawei.verdict, trueReadback: stageDone(opentopodatachain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...opentopodatachain.pendingItems,
      `queryScopedCount=${opentopodatachain.sendJudgePack.catalog.totalResults} 为 ${opentopodatachain.sendJudgePack.catalog.totalResultsScope},totalResults=null 不垫数`],
  };
  // 第一百七十门 optimade-structures:真链总装 8/8 pass,totalResults 为注册表/清单口径
  const optimadechain = assembleOptimadeStructuresTrueChain(input.optimade);
  const optimadeDoor: DoorOverview = {
    source: 'optimade-structures', door: 'official-open-api', endpoint: optimadechain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: optimadechain.catalogSha256, bytes: optimadechain.sendJudgePack.catalog.bytes,
    totalResults: optimadechain.sendJudgePack.catalog.totalResults,
    sampleCount: optimadechain.sendJudgePack.catalog.sampleCount, entryKeys: optimadechain.entryKeys,
    sendJudge: 'ready', baweiVerdict: optimadechain.bawei.verdict, trueReadback: stageDone(optimadechain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...optimadechain.pendingItems,
      `totalResults=${optimadechain.sendJudgePack.catalog.totalResults} 为 ${optimadechain.sendJudgePack.catalog.totalResultsScope}`],
  };
  // 第一百七十一门 osrm-route-driving:真链总装 8/8 pass,totalResults=null 不垫数
  const osrmchain = assembleOsrmRouteDrivingTrueChain(input.osrm);
  const osrmDoor: DoorOverview = {
    source: 'osrm-route-driving', door: 'official-open-api', endpoint: osrmchain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: osrmchain.catalogSha256, bytes: osrmchain.sendJudgePack.catalog.bytes,
    totalResults: null,
    sampleCount: osrmchain.sendJudgePack.catalog.sampleCount, entryKeys: osrmchain.entryKeys,
    sendJudge: 'ready', baweiVerdict: osrmchain.bawei.verdict, trueReadback: stageDone(osrmchain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...osrmchain.pendingItems,
      `totalResults=null:${osrmchain.sendJudgePack.catalog.totalResultsScope},不垫数`],
  };
  // 第一百七十二门 packagist-search:真链总装 8/8 pass,queryScopedCount 查询口径,totalResults=null 不垫数
  const packagistchain = assemblePackagistSearchTrueChain(input.packagist);
  const packagistDoor: DoorOverview = {
    source: 'packagist-search', door: 'official-open-api', endpoint: packagistchain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: packagistchain.catalogSha256, bytes: packagistchain.sendJudgePack.catalog.bytes,
    totalResults: null, queryScopedCount: packagistchain.sendJudgePack.catalog.totalResults,
    sampleCount: packagistchain.sendJudgePack.catalog.sampleCount, entryKeys: packagistchain.entryKeys,
    sendJudge: 'ready', baweiVerdict: packagistchain.bawei.verdict, trueReadback: stageDone(packagistchain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...packagistchain.pendingItems,
      `queryScopedCount=${packagistchain.sendJudgePack.catalog.totalResults} 为 ${packagistchain.sendJudgePack.catalog.totalResultsScope},totalResults=null 不垫数`],
  };
  // 第一百七十三门 paleobiodb-occurrences:真链总装 8/8 pass,queryScopedCount 查询口径,totalResults=null 不垫数
  const paleobiodbchain = assemblePaleobiodbTrueChain(input.paleobiodb);
  const paleobiodbDoor: DoorOverview = {
    source: 'paleobiodb-occurrences', door: 'official-open-api', endpoint: paleobiodbchain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: paleobiodbchain.catalogSha256, bytes: paleobiodbchain.sendJudgePack.catalog.bytes,
    totalResults: null, queryScopedCount: paleobiodbchain.sendJudgePack.catalog.totalResults,
    sampleCount: paleobiodbchain.sendJudgePack.catalog.sampleCount, entryKeys: paleobiodbchain.entryKeys,
    sendJudge: 'ready', baweiVerdict: paleobiodbchain.bawei.verdict, trueReadback: stageDone(paleobiodbchain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...paleobiodbchain.pendingItems,
      `queryScopedCount=${paleobiodbchain.sendJudgePack.catalog.totalResults} 为 ${paleobiodbchain.sendJudgePack.catalog.totalResultsScope},totalResults=null 不垫数`],
  };
  // 第一百七十四门 peeringdb-networks:真链总装 8/8 pass,totalResults=null 不垫数
  const peeringdbchain = assemblePeeringdbNetworksTrueChain(input.peeringdb);
  const peeringdbDoor: DoorOverview = {
    source: 'peeringdb-networks', door: 'official-open-api', endpoint: peeringdbchain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: peeringdbchain.catalogSha256, bytes: peeringdbchain.sendJudgePack.catalog.bytes,
    totalResults: null,
    sampleCount: peeringdbchain.sendJudgePack.catalog.sampleCount, entryKeys: peeringdbchain.entryKeys,
    sendJudge: 'ready', baweiVerdict: peeringdbchain.bawei.verdict, trueReadback: stageDone(peeringdbchain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...peeringdbchain.pendingItems,
      `totalResults=null:${peeringdbchain.sendJudgePack.catalog.totalResultsScope},不垫数`],
  };
  // 第一百七十五门 picsum:真链总装 8/8 pass,totalResults=null 不垫数
  const picsumchain = assemblePicsumTrueChain(input.picsum);
  const picsumDoor: DoorOverview = {
    source: 'picsum', door: 'official-open-api', endpoint: picsumchain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: picsumchain.catalogSha256, bytes: picsumchain.sendJudgePack.catalog.bytes,
    totalResults: null,
    sampleCount: picsumchain.sendJudgePack.catalog.sampleCount, entryKeys: picsumchain.entryKeys,
    sendJudge: 'ready', baweiVerdict: picsumchain.bawei.verdict, trueReadback: stageDone(picsumchain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...picsumchain.pendingItems,
      `totalResults=null:${picsumchain.sendJudgePack.catalog.totalResultsScope},不垫数`],
  };
  // 第一百七十六门 plos-search:真链总装 8/8 pass,queryScopedCount 查询口径,totalResults=null 不垫数
  const ploschain = assemblePlosTrueChain(input.plos);
  const plosDoor: DoorOverview = {
    source: 'plos-search', door: 'official-open-api', endpoint: ploschain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: ploschain.catalogSha256, bytes: ploschain.sendJudgePack.catalog.bytes,
    totalResults: null, queryScopedCount: ploschain.sendJudgePack.catalog.totalResults,
    sampleCount: ploschain.sendJudgePack.catalog.sampleCount, entryKeys: ploschain.entryKeys,
    sendJudge: 'ready', baweiVerdict: ploschain.bawei.verdict, trueReadback: stageDone(ploschain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...ploschain.pendingItems,
      `queryScopedCount=${ploschain.sendJudgePack.catalog.totalResults} 为 ${ploschain.sendJudgePack.catalog.totalResultsScope},totalResults=null 不垫数`],
  };
  // 第一百七十七门 poetrydb-authors:真链总装 8/8 pass,totalResults 为注册表/清单口径
  const poetrydbchain = assemblePoetryDbAuthorsTrueChain(input.poetrydb);
  const poetrydbDoor: DoorOverview = {
    source: 'poetrydb-authors', door: 'official-open-api', endpoint: poetrydbchain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: poetrydbchain.catalogSha256, bytes: poetrydbchain.sendJudgePack.catalog.bytes,
    totalResults: poetrydbchain.sendJudgePack.catalog.totalResults,
    sampleCount: poetrydbchain.sendJudgePack.catalog.sampleCount, entryKeys: poetrydbchain.entryKeys,
    sendJudge: 'ready', baweiVerdict: poetrydbchain.bawei.verdict, trueReadback: stageDone(poetrydbchain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...poetrydbchain.pendingItems,
      `totalResults=${poetrydbchain.sendJudgePack.catalog.totalResults} 为 ${poetrydbchain.sendJudgePack.catalog.totalResultsScope}`],
  };
  // 第一百七十八门 pokeapi-pokemon:真链总装 8/8 pass,totalResults 为注册表/清单口径
  const pokeapichain = assemblePokeapiTrueChain(input.pokeapi);
  const pokeapiDoor: DoorOverview = {
    source: 'pokeapi-pokemon', door: 'official-open-api', endpoint: pokeapichain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: pokeapichain.catalogSha256, bytes: pokeapichain.sendJudgePack.catalog.bytes,
    totalResults: pokeapichain.sendJudgePack.catalog.totalResults,
    sampleCount: pokeapichain.sendJudgePack.catalog.sampleCount, entryKeys: pokeapichain.entryKeys.map(String),
    sendJudge: 'ready', baweiVerdict: pokeapichain.bawei.verdict, trueReadback: stageDone(pokeapichain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...pokeapichain.pendingItems,
      `totalResults=${pokeapichain.sendJudgePack.catalog.totalResults} 为 ${pokeapichain.sendJudgePack.catalog.totalResultsScope}`],
  };
  // 第一百七十九门 postcodes-uk:真链总装 8/8 pass,totalResults=null 不垫数
  const postcodeschain = assemblePostcodesUkTrueChain(input.postcodes);
  const postcodesDoor: DoorOverview = {
    source: 'postcodes-uk', door: 'official-open-api', endpoint: postcodeschain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: postcodeschain.catalogSha256, bytes: postcodeschain.sendJudgePack.catalog.bytes,
    totalResults: null,
    sampleCount: postcodeschain.sendJudgePack.catalog.sampleCount, entryKeys: postcodeschain.entryKeys,
    sendJudge: 'ready', baweiVerdict: postcodeschain.bawei.verdict, trueReadback: stageDone(postcodeschain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...postcodeschain.pendingItems,
      `totalResults=null:${postcodeschain.sendJudgePack.catalog.totalResultsScope},不垫数`],
  };
  // 第一百八十门 pubmed-esearch:真链总装 8/8 pass,queryScopedCount 查询口径,totalResults=null 不垫数
  const pubmedchain = assemblePubmedEsearchTrueChain(input.pubmed);
  const pubmedDoor: DoorOverview = {
    source: 'pubmed-esearch', door: 'official-open-api', endpoint: pubmedchain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: pubmedchain.catalogSha256, bytes: pubmedchain.sendJudgePack.catalog.bytes,
    totalResults: null, queryScopedCount: pubmedchain.sendJudgePack.catalog.totalResults,
    sampleCount: pubmedchain.sendJudgePack.catalog.sampleCount, entryKeys: pubmedchain.entryKeys,
    sendJudge: 'ready', baweiVerdict: pubmedchain.bawei.verdict, trueReadback: stageDone(pubmedchain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...pubmedchain.pendingItems,
      `queryScopedCount=${pubmedchain.sendJudgePack.catalog.totalResults} 为 ${pubmedchain.sendJudgePack.catalog.totalResultsScope},totalResults=null 不垫数`],
  };
  // 第一百八十一门 pypi-package:真链总装 8/8 pass,totalResults=null 不垫数
  const pypichain = assemblePypiTrueChain(input.pypi);
  const pypiDoor: DoorOverview = {
    source: 'pypi-package', door: 'official-open-api', endpoint: pypichain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: pypichain.catalogSha256, bytes: pypichain.sendJudgePack.catalog.bytes,
    totalResults: null,
    sampleCount: pypichain.sendJudgePack.catalog.sampleCount, entryKeys: pypichain.entryKeys,
    sendJudge: 'ready', baweiVerdict: pypichain.bawei.verdict, trueReadback: stageDone(pypichain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...pypichain.pendingItems,
      `totalResults=null:${pypichain.sendJudgePack.catalog.totalResultsScope},不垫数`],
  };
  // 第一百八十二门 rcsb-pdb-entries:真链总装 8/8 pass,queryScopedCount 查询口径,totalResults=null 不垫数
  const rcsbchain = assembleRcsbTrueChain(input.rcsb);
  const rcsbDoor: DoorOverview = {
    source: 'rcsb-pdb-entries', door: 'official-open-api', endpoint: rcsbchain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: rcsbchain.catalogSha256, bytes: rcsbchain.sendJudgePack.catalog.bytes,
    totalResults: null, queryScopedCount: rcsbchain.sendJudgePack.catalog.totalResults,
    sampleCount: rcsbchain.sendJudgePack.catalog.sampleCount, entryKeys: rcsbchain.entryKeys,
    sendJudge: 'ready', baweiVerdict: rcsbchain.bawei.verdict, trueReadback: stageDone(rcsbchain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...rcsbchain.pendingItems,
      `queryScopedCount=${rcsbchain.sendJudgePack.catalog.totalResults} 为 ${rcsbchain.sendJudgePack.catalog.totalResultsScope},totalResults=null 不垫数`],
  };
  // 第一百八十三门 reactome-search:真链总装 8/8 pass,queryScopedCount 查询口径,totalResults=null 不垫数
  const reactomechain = assembleReactomeTrueChain(input.reactome);
  const reactomeDoor: DoorOverview = {
    source: 'reactome-search', door: 'official-open-api', endpoint: reactomechain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: reactomechain.catalogSha256, bytes: reactomechain.sendJudgePack.catalog.bytes,
    totalResults: null, queryScopedCount: reactomechain.sendJudgePack.catalog.totalResults,
    sampleCount: reactomechain.sendJudgePack.catalog.sampleCount, entryKeys: reactomechain.entryKeys,
    sendJudge: 'ready', baweiVerdict: reactomechain.bawei.verdict, trueReadback: stageDone(reactomechain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...reactomechain.pendingItems,
      `queryScopedCount=${reactomechain.sendJudgePack.catalog.totalResults} 为 ${reactomechain.sendJudgePack.catalog.totalResultsScope},totalResults=null 不垫数`],
  };
  // 第一百八十四门 rickandmorty-characters:真链总装 8/8 pass,totalResults 为注册表/清单口径
  const rickandmortychain = assembleRickAndMortyCharactersTrueChain(input.rickandmorty);
  const rickandmortyDoor: DoorOverview = {
    source: 'rickandmorty-characters', door: 'official-open-api', endpoint: rickandmortychain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: rickandmortychain.catalogSha256, bytes: rickandmortychain.sendJudgePack.catalog.bytes,
    totalResults: rickandmortychain.sendJudgePack.catalog.totalResults,
    sampleCount: rickandmortychain.sendJudgePack.catalog.sampleCount, entryKeys: rickandmortychain.entryKeys.map(String),
    sendJudge: 'ready', baweiVerdict: rickandmortychain.bawei.verdict, trueReadback: stageDone(rickandmortychain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...rickandmortychain.pendingItems,
      `totalResults=${rickandmortychain.sendJudgePack.catalog.totalResults} 为 ${rickandmortychain.sendJudgePack.catalog.totalResultsScope}`],
  };
  // 第一百八十五门 rubygems-search:真链总装 8/8 pass,totalResults=null 不垫数
  const rubygemschain = assembleRubyGemsTrueChain(input.rubygems);
  const rubygemsDoor: DoorOverview = {
    source: 'rubygems-search', door: 'official-open-api', endpoint: rubygemschain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: rubygemschain.catalogSha256, bytes: rubygemschain.sendJudgePack.catalog.bytes,
    totalResults: null,
    sampleCount: rubygemschain.sendJudgePack.catalog.sampleCount, entryKeys: rubygemschain.entryKeys,
    sendJudge: 'ready', baweiVerdict: rubygemschain.bawei.verdict, trueReadback: stageDone(rubygemschain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...rubygemschain.pendingItems,
      `totalResults=null:${rubygemschain.sendJudgePack.catalog.totalResultsScope},不垫数`],
  };
  // 第一百八十六门 sampleapis-coffee:真链总装 8/8 pass,totalResults=null 不垫数
  const sampleapischain = assembleSampleapisCoffeeTrueChain(input.sampleapis);
  const sampleapisDoor: DoorOverview = {
    source: 'sampleapis-coffee', door: 'official-open-api', endpoint: sampleapischain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: sampleapischain.catalogSha256, bytes: sampleapischain.sendJudgePack.catalog.bytes,
    totalResults: null,
    sampleCount: sampleapischain.sendJudgePack.catalog.sampleCount, entryKeys: sampleapischain.entryKeys.map(String),
    sendJudge: 'ready', baweiVerdict: sampleapischain.bawei.verdict, trueReadback: stageDone(sampleapischain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...sampleapischain.pendingItems,
      `totalResults=null:${sampleapischain.sendJudgePack.catalog.totalResultsScope},不垫数`],
  };
  // 第一百八十七门 scryfall-cards-search:真链总装 8/8 pass,queryScopedCount 查询口径,totalResults=null 不垫数
  const scryfallchain = assembleScryfallCardsSearchTrueChain(input.scryfall);
  const scryfallDoor: DoorOverview = {
    source: 'scryfall-cards-search', door: 'official-open-api', endpoint: scryfallchain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: scryfallchain.catalogSha256, bytes: scryfallchain.sendJudgePack.catalog.bytes,
    totalResults: null, queryScopedCount: scryfallchain.sendJudgePack.catalog.totalResults,
    sampleCount: scryfallchain.sendJudgePack.catalog.sampleCount, entryKeys: scryfallchain.entryKeys,
    sendJudge: 'ready', baweiVerdict: scryfallchain.bawei.verdict, trueReadback: stageDone(scryfallchain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...scryfallchain.pendingItems,
      `queryScopedCount=${scryfallchain.sendJudgePack.catalog.totalResults} 为 ${scryfallchain.sendJudgePack.catalog.totalResultsScope},totalResults=null 不垫数`],
  };
  // 第一八八门 socrata-catalog:真链总装 8/8 pass,queryScopedCount 查询口径,totalResults=null 不垫数
  const socratachain = assembleSocrataTrueChain(input.socrata);
  const socrataDoor: DoorOverview = {
    source: 'socrata-catalog', door: 'official-open-api', endpoint: socratachain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: socratachain.catalogSha256, bytes: socratachain.sendJudgePack.catalog.bytes,
    totalResults: null, queryScopedCount: socratachain.sendJudgePack.catalog.totalResults,
    sampleCount: socratachain.sendJudgePack.catalog.sampleCount, entryKeys: socratachain.entryKeys,
    sendJudge: 'ready', baweiVerdict: socratachain.bawei.verdict, trueReadback: stageDone(socratachain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...socratachain.pendingItems,
      `queryScopedCount=${socratachain.sendJudgePack.catalog.totalResults} 为 ${socratachain.sendJudgePack.catalog.totalResultsScope},totalResults=null 不垫数`],
  };
  // 第一八九门 spaceflight-articles:真链总装 8/8 pass,queryScopedCount 查询口径,totalResults=null 不垫数
  const spaceflightchain = assembleSpaceflightArticlesTrueChain(input.spaceflight);
  const spaceflightDoor: DoorOverview = {
    source: 'spaceflight-articles', door: 'official-open-api', endpoint: spaceflightchain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: spaceflightchain.catalogSha256, bytes: spaceflightchain.sendJudgePack.catalog.bytes,
    totalResults: null, queryScopedCount: spaceflightchain.sendJudgePack.catalog.totalResults,
    sampleCount: spaceflightchain.sendJudgePack.catalog.sampleCount, entryKeys: spaceflightchain.entryKeys.map(String),
    sendJudge: 'ready', baweiVerdict: spaceflightchain.bawei.verdict, trueReadback: stageDone(spaceflightchain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...spaceflightchain.pendingItems,
      `queryScopedCount=${spaceflightchain.sendJudgePack.catalog.totalResults} 为 ${spaceflightchain.sendJudgePack.catalog.totalResultsScope},totalResults=null 不垫数`],
  };
  // 第一九零门 ssb-subjects:真链总装 8/8 pass,totalResults=null 不垫数
  const ssbchain = assembleSsbTrueChain(input.ssb);
  const ssbDoor: DoorOverview = {
    source: 'ssb-subjects', door: 'official-open-api', endpoint: ssbchain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: ssbchain.catalogSha256, bytes: ssbchain.sendJudgePack.catalog.bytes,
    totalResults: null,
    sampleCount: ssbchain.sendJudgePack.catalog.sampleCount, entryKeys: ssbchain.entryKeys,
    sendJudge: 'ready', baweiVerdict: ssbchain.bawei.verdict, trueReadback: stageDone(ssbchain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...ssbchain.pendingItems,
      `totalResults=null:${ssbchain.sendJudgePack.catalog.totalResultsScope},不垫数`],
  };
  // 第一九一门 sunrisesunset-solar:真链总装 8/8 pass,totalResults=null 不垫数
  const sunrisechain = assembleSunriseSunsetTrueChain(input.sunrise);
  const sunriseDoor: DoorOverview = {
    source: 'sunrisesunset-solar', door: 'official-open-api', endpoint: sunrisechain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: sunrisechain.catalogSha256, bytes: sunrisechain.sendJudgePack.catalog.bytes,
    totalResults: null,
    sampleCount: sunrisechain.sendJudgePack.catalog.sampleCount, entryKeys: sunrisechain.entryKeys,
    sendJudge: 'ready', baweiVerdict: sunrisechain.bawei.verdict, trueReadback: stageDone(sunrisechain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...sunrisechain.pendingItems,
      `totalResults=null:${sunrisechain.sendJudgePack.catalog.totalResultsScope},不垫数`],
  };
  // 第一九二门 swapi-starships:真链总装 8/8 pass,queryScopedCount 查询口径,totalResults=null 不垫数
  const swapichain = assembleSwapiStarshipsTrueChain(input.swapi);
  const swapiDoor: DoorOverview = {
    source: 'swapi-starships', door: 'official-open-api', endpoint: swapichain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: swapichain.catalogSha256, bytes: swapichain.sendJudgePack.catalog.bytes,
    totalResults: null, queryScopedCount: swapichain.sendJudgePack.catalog.totalResults,
    sampleCount: swapichain.sendJudgePack.catalog.sampleCount, entryKeys: swapichain.entryKeys,
    sendJudge: 'ready', baweiVerdict: swapichain.bawei.verdict, trueReadback: stageDone(swapichain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...swapichain.pendingItems,
      `queryScopedCount=${swapichain.sendJudgePack.catalog.totalResults} 为 ${swapichain.sendJudgePack.catalog.totalResultsScope},totalResults=null 不垫数`],
  };
  // 第一九三门 swpc-alerts:真链总装 8/8 pass,totalResults 为注册表/清单口径
  const swpcchain = assembleSwpcTrueChain(input.swpc);
  const swpcDoor: DoorOverview = {
    source: 'swpc-alerts', door: 'official-open-api', endpoint: swpcchain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: swpcchain.catalogSha256, bytes: swpcchain.sendJudgePack.catalog.bytes,
    totalResults: swpcchain.sendJudgePack.catalog.totalResults,
    sampleCount: swpcchain.sendJudgePack.catalog.sampleCount, entryKeys: swpcchain.entryKeys,
    sendJudge: 'ready', baweiVerdict: swpcchain.bawei.verdict, trueReadback: stageDone(swpcchain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...swpcchain.pendingItems,
      `totalResults=${swpcchain.sendJudgePack.catalog.totalResults} 为 ${swpcchain.sendJudgePack.catalog.totalResultsScope}`],
  };
  // 第一九四门 un-comtrade-preview:真链总装 8/8 pass,queryScopedCount 查询口径,totalResults=null 不垫数
  const uncomtradechain = assembleUnComtradePreviewTrueChain(input.uncomtrade);
  const uncomtradeDoor: DoorOverview = {
    source: 'un-comtrade-preview', door: 'official-open-api', endpoint: uncomtradechain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: uncomtradechain.catalogSha256, bytes: uncomtradechain.sendJudgePack.catalog.bytes,
    totalResults: null, queryScopedCount: uncomtradechain.sendJudgePack.catalog.totalResults,
    sampleCount: uncomtradechain.sendJudgePack.catalog.sampleCount, entryKeys: uncomtradechain.entryKeys,
    sendJudge: 'ready', baweiVerdict: uncomtradechain.bawei.verdict, trueReadback: stageDone(uncomtradechain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...uncomtradechain.pendingItems,
      `queryScopedCount=${uncomtradechain.sendJudgePack.catalog.totalResults} 为 ${uncomtradechain.sendJudgePack.catalog.totalResultsScope},totalResults=null 不垫数`],
  };
  // 第一九五门 un-sdg-goals:真链总装 8/8 pass,totalResults 为清单/接口总数口径
  const unsdgchain = assembleUnSdgTrueChain(input.unsdg);
  const unsdgDoor: DoorOverview = {
    source: 'un-sdg-goals', door: 'official-open-api', endpoint: unsdgchain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: unsdgchain.catalogSha256, bytes: unsdgchain.sendJudgePack.catalog.bytes,
    totalResults: unsdgchain.sendJudgePack.catalog.totalResults,
    sampleCount: unsdgchain.sendJudgePack.catalog.sampleCount, entryKeys: unsdgchain.entryKeys,
    sendJudge: 'ready', baweiVerdict: unsdgchain.bawei.verdict, trueReadback: stageDone(unsdgchain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...unsdgchain.pendingItems,
      `totalResults=${unsdgchain.sendJudgePack.catalog.totalResults} 为 ${unsdgchain.sendJudgePack.catalog.totalResultsScope}`],
  };
  // 第一九六门 unhcr-population:真链总装 8/8 pass,totalResults=null 不垫数
  const unhcrchain = assembleUnhcrPopulationTrueChain(input.unhcr);
  const unhcrDoor: DoorOverview = {
    source: 'unhcr-population', door: 'official-open-api', endpoint: unhcrchain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: unhcrchain.catalogSha256, bytes: unhcrchain.sendJudgePack.catalog.bytes,
    totalResults: null,
    sampleCount: unhcrchain.sendJudgePack.catalog.sampleCount, entryKeys: unhcrchain.entryKeys,
    sendJudge: 'ready', baweiVerdict: unhcrchain.bawei.verdict, trueReadback: stageDone(unhcrchain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...unhcrchain.pendingItems,
      `totalResults=null:${unhcrchain.sendJudgePack.catalog.totalResultsScope},不垫数`],
  };
  // 第一九七门 usgs-water-streamflow:真链总装 8/8 pass,totalResults=null 不垫数
  const usgswaterchain = assembleUsgsWaterStreamflowTrueChain(input.usgswater);
  const usgswaterDoor: DoorOverview = {
    source: 'usgs-water-streamflow', door: 'official-open-api', endpoint: usgswaterchain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: usgswaterchain.catalogSha256, bytes: usgswaterchain.sendJudgePack.catalog.bytes,
    totalResults: null,
    sampleCount: usgswaterchain.sendJudgePack.catalog.sampleCount, entryKeys: usgswaterchain.entryKeys,
    sendJudge: 'ready', baweiVerdict: usgswaterchain.bawei.verdict, trueReadback: stageDone(usgswaterchain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...usgswaterchain.pendingItems,
      `totalResults=null:${usgswaterchain.sendJudgePack.catalog.totalResultsScope},不垫数`],
  };
  // 第一九八门 vam-objects:真链总装 8/8 pass,queryScopedCount 查询口径,totalResults=null 不垫数
  const vamchain = assembleVamTrueChain(input.vam);
  const vamDoor: DoorOverview = {
    source: 'vam-objects', door: 'official-open-api', endpoint: vamchain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: vamchain.catalogSha256, bytes: vamchain.sendJudgePack.catalog.bytes,
    totalResults: null, queryScopedCount: vamchain.sendJudgePack.catalog.totalResults,
    sampleCount: vamchain.sendJudgePack.catalog.sampleCount, entryKeys: vamchain.entryKeys,
    sendJudge: 'ready', baweiVerdict: vamchain.bawei.verdict, trueReadback: stageDone(vamchain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...vamchain.pendingItems,
      `queryScopedCount=${vamchain.sendJudgePack.catalog.totalResults} 为 ${vamchain.sendJudgePack.catalog.totalResultsScope},totalResults=null 不垫数`],
  };
  // 第一九九门 wikipedia-search:真链总装 8/8 pass,queryScopedCount 查询口径,totalResults=null 不垫数
  const wikipediachain = assembleWikipediaSearchTrueChain(input.wikipedia);
  const wikipediaDoor: DoorOverview = {
    source: 'wikipedia-search', door: 'official-open-api', endpoint: wikipediachain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: wikipediachain.catalogSha256, bytes: wikipediachain.sendJudgePack.catalog.bytes,
    totalResults: null, queryScopedCount: wikipediachain.sendJudgePack.catalog.totalResults,
    sampleCount: wikipediachain.sendJudgePack.catalog.sampleCount, entryKeys: wikipediachain.entryKeys.map(String),
    sendJudge: 'ready', baweiVerdict: wikipediachain.bawei.verdict, trueReadback: stageDone(wikipediachain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...wikipediachain.pendingItems,
      `queryScopedCount=${wikipediachain.sendJudgePack.catalog.totalResults} 为 ${wikipediachain.sendJudgePack.catalog.totalResultsScope},totalResults=null 不垫数`],
  };
  // 第二零零门 wordpress-plugins:真链总装 8/8 pass,queryScopedCount 查询口径,totalResults=null 不垫数
  const wordpresschain = assembleWordpressPluginsTrueChain(input.wordpress);
  const wordpressDoor: DoorOverview = {
    source: 'wordpress-plugins', door: 'official-open-api', endpoint: wordpresschain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: wordpresschain.catalogSha256, bytes: wordpresschain.sendJudgePack.catalog.bytes,
    totalResults: null, queryScopedCount: wordpresschain.sendJudgePack.catalog.totalResults,
    sampleCount: wordpresschain.sendJudgePack.catalog.sampleCount, entryKeys: wordpresschain.entryKeys,
    sendJudge: 'ready', baweiVerdict: wordpresschain.bawei.verdict, trueReadback: stageDone(wordpresschain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...wordpresschain.pendingItems,
      `queryScopedCount=${wordpresschain.sendJudgePack.catalog.totalResults} 为 ${wordpresschain.sendJudgePack.catalog.totalResultsScope},totalResults=null 不垫数`],
  };
  // 第二零一门 worms-aphia-records:真链总装 8/8 pass,totalResults=null 不垫数
  const wormschain = assembleWormsAphiaRecordsTrueChain(input.worms);
  const wormsDoor: DoorOverview = {
    source: 'worms-aphia-records', door: 'official-open-api', endpoint: wormschain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: wormschain.catalogSha256, bytes: wormschain.sendJudgePack.catalog.bytes,
    totalResults: null,
    sampleCount: wormschain.sendJudgePack.catalog.sampleCount, entryKeys: wormschain.entryKeys,
    sendJudge: 'ready', baweiVerdict: wormschain.bawei.verdict, trueReadback: stageDone(wormschain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...wormschain.pendingItems,
      `totalResults=null:${wormschain.sendJudgePack.catalog.totalResultsScope},不垫数`],
  };
  // 第二零二门 ygoprodeck-cards:真链总装 8/8 pass,totalResults 为清单/接口总数口径
  const ygoprodeckchain = assembleYgoprodeckCardsTrueChain(input.ygoprodeck);
  const ygoprodeckDoor: DoorOverview = {
    source: 'ygoprodeck-cards', door: 'official-open-api', endpoint: ygoprodeckchain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: ygoprodeckchain.catalogSha256, bytes: ygoprodeckchain.sendJudgePack.catalog.bytes,
    totalResults: ygoprodeckchain.sendJudgePack.catalog.totalResults,
    sampleCount: ygoprodeckchain.sendJudgePack.catalog.sampleCount, entryKeys: ygoprodeckchain.entryKeys.map(String),
    sendJudge: 'ready', baweiVerdict: ygoprodeckchain.bawei.verdict, trueReadback: stageDone(ygoprodeckchain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...ygoprodeckchain.pendingItems,
      `totalResults=${ygoprodeckchain.sendJudgePack.catalog.totalResults} 为 ${ygoprodeckchain.sendJudgePack.catalog.totalResultsScope}`],
  };
  // 第二零三门 zenodo-records:真链总装 8/8 pass,queryScopedCount 查询口径,totalResults=null 不垫数
  const zenodochain = assembleZenodoTrueChain(input.zenodo);
  const zenodoDoor: DoorOverview = {
    source: 'zenodo-records', door: 'official-open-api', endpoint: zenodochain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: zenodochain.catalogSha256, bytes: zenodochain.sendJudgePack.catalog.bytes,
    totalResults: null, queryScopedCount: zenodochain.sendJudgePack.catalog.totalResults,
    sampleCount: zenodochain.sendJudgePack.catalog.sampleCount, entryKeys: zenodochain.entryKeys.map(String),
    sendJudge: 'ready', baweiVerdict: zenodochain.bawei.verdict, trueReadback: stageDone(zenodochain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...zenodochain.pendingItems,
      `queryScopedCount=${zenodochain.sendJudgePack.catalog.totalResults} 为 ${zenodochain.sendJudgePack.catalog.totalResultsScope},totalResults=null 不垫数`],
  };
  // 第二零四门 zippopotam-postal:真链总装 8/8 pass,queryScopedCount 查询口径,totalResults=null 不垫数
  const zippopotamchain = assembleZippopotamPostalTrueChain(input.zippopotam);
  const zippopotamDoor: DoorOverview = {
    source: 'zippopotam-postal', door: 'official-open-api', endpoint: zippopotamchain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: zippopotamchain.catalogSha256, bytes: zippopotamchain.sendJudgePack.catalog.bytes,
    totalResults: null, queryScopedCount: zippopotamchain.sendJudgePack.catalog.totalResults,
    sampleCount: zippopotamchain.sendJudgePack.catalog.sampleCount, entryKeys: zippopotamchain.entryKeys,
    sendJudge: 'ready', baweiVerdict: zippopotamchain.bawei.verdict, trueReadback: stageDone(zippopotamchain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...zippopotamchain.pendingItems,
      `queryScopedCount=${zippopotamchain.sendJudgePack.catalog.totalResults} 为 ${zippopotamchain.sendJudgePack.catalog.totalResultsScope},totalResults=null 不垫数`],
  };
  // 第二零五门 thecocktaildb-search:真链总装 8/8 pass,queryScopedCount 查询口径,totalResults=null 不垫数
  const cocktailchain = assembleTheCocktailDbSearchTrueChain(input.thecocktaildb);
  const thecocktaildbDoor: DoorOverview = {
    source: 'thecocktaildb-search', door: 'official-open-api', endpoint: cocktailchain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: cocktailchain.catalogSha256, bytes: cocktailchain.sendJudgePack.catalog.bytes,
    totalResults: null, queryScopedCount: cocktailchain.sendJudgePack.catalog.totalResults,
    sampleCount: cocktailchain.sendJudgePack.catalog.sampleCount, entryKeys: cocktailchain.entryKeys,
    sendJudge: 'ready', baweiVerdict: cocktailchain.bawei.verdict, trueReadback: stageDone(cocktailchain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...cocktailchain.pendingItems,
      `queryScopedCount=${cocktailchain.sendJudgePack.catalog.totalResults} 为 ${cocktailchain.sendJudgePack.catalog.totalResultsScope},totalResults=null 不垫数`],
  };
  // 第二零六门 themealdb-search:真链总装 8/8 pass,queryScopedCount 查询口径,totalResults=null 不垫数
  const mealchain = assembleTheMealDbSearchTrueChain(input.themealdb);
  const themealdbDoor: DoorOverview = {
    source: 'themealdb-search', door: 'official-open-api', endpoint: mealchain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: mealchain.catalogSha256, bytes: mealchain.sendJudgePack.catalog.bytes,
    totalResults: null, queryScopedCount: mealchain.sendJudgePack.catalog.totalResults,
    sampleCount: mealchain.sendJudgePack.catalog.sampleCount, entryKeys: mealchain.entryKeys,
    sendJudge: 'ready', baweiVerdict: mealchain.bawei.verdict, trueReadback: stageDone(mealchain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...mealchain.pendingItems,
      `queryScopedCount=${mealchain.sendJudgePack.catalog.totalResults} 为 ${mealchain.sendJudgePack.catalog.totalResultsScope},totalResults=null 不垫数`],
  };
  // 第二零七门 tvmaze-shows-search:真链总装 8/8 pass,queryScopedCount 查询口径,totalResults=null 不垫数
  const tvmazechain = assembleTvmazeShowsTrueChain(input.tvmaze);
  const tvmazeDoor: DoorOverview = {
    source: 'tvmaze-shows-search', door: 'official-open-api', endpoint: tvmazechain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: tvmazechain.catalogSha256, bytes: tvmazechain.sendJudgePack.catalog.bytes,
    totalResults: null, queryScopedCount: tvmazechain.sendJudgePack.catalog.totalResults,
    sampleCount: tvmazechain.sendJudgePack.catalog.sampleCount, entryKeys: tvmazechain.entryKeys.map(String),
    sendJudge: 'ready', baweiVerdict: tvmazechain.bawei.verdict, trueReadback: stageDone(tvmazechain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...tvmazechain.pendingItems,
      `queryScopedCount=${tvmazechain.sendJudgePack.catalog.totalResults} 为 ${tvmazechain.sendJudgePack.catalog.totalResultsScope},totalResults=null 不垫数`],
  };
  // 第二零八门 ucsc-genomes:真链总装 8/8 pass,totalResults 为响应映射计数口径
  const ucscchain = assembleUcscGenomesTrueChain(input.ucsc);
  const ucscDoor: DoorOverview = {
    source: 'ucsc-genomes', door: 'official-open-api', endpoint: ucscchain.sendJudgePack.catalog.endpoint,
    catalogState: 'registered', sha256: ucscchain.catalogSha256, bytes: ucscchain.sendJudgePack.catalog.bytes,
    totalResults: ucscchain.sendJudgePack.catalog.totalResults,
    sampleCount: ucscchain.sendJudgePack.catalog.sampleCount, entryKeys: ucscchain.entryKeys,
    sendJudge: 'ready', baweiVerdict: ucscchain.bawei.verdict, trueReadback: stageDone(ucscchain.stages, '真读回读'),
    delivered: false, chainClosed: false,
    pendingItems: [...ucscchain.pendingItems,
      `totalResults=${ucscchain.sendJudgePack.catalog.totalResults} 为 ${ucscchain.sendJudgePack.catalog.totalResultsScope}`],
  };
  const doors = [arxivDoor, crossrefDoor, europepmcDoor, worldbankDoor, usgsDoor, secDoor, treasuryDoor, gbifDoor, pubchemDoor, femaDoor, eurostatDoor, clinicalDoor, openfdaDoor, federalDoor, locDoor, nwsDoor, blsDoor, usaspendingDoor, nasaDoor, noaaDoor, cdcDoor, epaDoor, whoDoor, carbonDoor, uniprotDoor, nhtsaDoor, openFoodDoor, clevelandDoor, itunesDoor, ukDoor, wikidataDoor, githubDoor, govukDoor, nvdDoor, nominatimDoor, npmDoor, ukparliamentDoor, tflDoor, eafloodsDoor, fsaDoor, openlibraryDoor, ripestatDoor, coingeckoDoor, wikimediaDoor, metnoDoor, mlbDoor, awcmetarDoor, cratesioDoor, inaturalistDoor, chemblDoor, dataciteDoor, gleifDoor, orcidDoor, internetarchiveDoor, doajDoor, rorDoor, hdxDoor, adviceslipDoor, agifyDoor, archlinuxDoor, articDoor, biorxivDoor, bitbucketDoor, brightskyDoor, canadaopendataDoor, catalogueoflifeDoor, catfactDoor, celestrakDoor, cernDoor, cfpbDoor, chesscomDoor, chucknorrisDoor, cisaDoor, citybikesDoor, clinicaltablesDoor, cmsDoor, codeforcesDoor, coinbaseDoor, coinpaprikaDoor, dailymedDoor, datagouvfrDoor, datagovsgDoor, datagovukDoor, datamuseDoor, dbnomicsDoor, dbpediaDoor, deezerDoor, defillamaDoor, devtoDoor, dictionaryapiDoor, digimonDoor, disneyDoor, dockerhubDoor, dogapiDoor, ebiolsDoor, ecbDoor, ecccDoor, ecfrDoor, emojihubDoor, endoflifeDoor, ensemblDoor, eolDoor, eonetDoor, exchangerateDoor, exoplanetDoor, fbiDoor, fdicDoor, firstepssDoor, flathubDoor, frankfurterDoor, fruityviceDoor, genderizeDoor, geonetDoor, ghibliDoor, gitlabDoor, googlednsDoor, gutendexDoor, gvpDoor, halDoor, hexDoor, hgncDoor, hipolabsDoor, hkoDoor, hnDoor, huggingfaceDoor, ibgeDoor, imfDoor, inspireDoor, itisDoor, jmaDoor, jokeapiDoor, jolpicaDoor, jplcadDoor, keggDoor, krakenDoor, languagetoolDoor, launchlibraryDoor, lichessDoor, mangadexDoor, mavenDoor, mempoolDoor, meshDoor, metdepartmentsDoor, metacpanDoor, metmuseumDoor, mozillaDoor, musicbrainzDoor, nagerDoor, nationalizeDoor, nbpDoor, ncbiDoor, nhlDoor, nobelDoor, nodejsDoor, nsfDoor, nugetDoor, nyc311Door, nyfedDoor, obisDoor, onsDoor, openaireDoor, openalexDoor, opendotaDoor, openligadbDoor, openmeteoDoor, opensensemapDoor, openskyDoor, opentdbDoor, opentopodataDoor, optimadeDoor, osrmDoor, packagistDoor, paleobiodbDoor, peeringdbDoor, picsumDoor, plosDoor, poetrydbDoor, pokeapiDoor, postcodesDoor, pubmedDoor, pypiDoor, rcsbDoor, reactomeDoor, rickandmortyDoor, rubygemsDoor, sampleapisDoor, scryfallDoor, socrataDoor, spaceflightDoor, ssbDoor, sunriseDoor, swapiDoor, swpcDoor, uncomtradeDoor, unsdgDoor, unhcrDoor, usgswaterDoor, vamDoor, wikipediaDoor, wordpressDoor, wormsDoor, ygoprodeckDoor, zenodoDoor, zippopotamDoor, thecocktaildbDoor, themealdbDoor, tvmazeDoor, ucscDoor];
  return {
    kind: 'meaning-engine-doors-overview', cmd: 'CMD20261225254', doors,
    totals: {
      doors: 208,
      reconInProgress: doors.filter((d) => d.catalogState === 'recon-in-progress').length,
      baweiPass: doors.filter((d) => d.baweiVerdict === 'pass').length,
      catalogRegistered: doors.filter((d) => d.catalogState === 'registered').length,
      draft: doors.filter((d) => d.catalogState === 'draft-not-sent').length,
      sendJudgeReady: doors.filter((d) => d.sendJudge === 'ready').length,
      trueReadbackDone: doors.filter((d) => d.trueReadback === 'done').length,
      delivered: 0, chainClosed: 0,
      sampleEntries: doors.reduce((n, d) => n + d.sampleCount, 0),
      // 仅真 totalResults 计入;查询/类型/语言口径 null 不计(BLS/NASA/NOAA/WHO/UniProt/NHTSA/食品/克利夫兰/UK警队/GitHub/GOV.UK/NVD/npm/UK议会/TfL/FSA/OpenLibrary/RIPEstat/Wikimedia同,CDC 数据集全集计入)
      totalResultsSum: doors.reduce((n, d) => n + (d.totalResults ?? 0), 0),
    },
    accepted: false, price: null,
  };
}
