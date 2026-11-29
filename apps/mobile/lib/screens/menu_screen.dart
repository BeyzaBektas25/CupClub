import 'package:flutter/material.dart';

import '../services/favorite_service.dart';
import '../models/branch.dart';
import '../models/category.dart';
import '../models/branch_product.dart';
import '../models/product_option.dart';
import '../models/product_option_group.dart';
import '../services/api_service.dart';
import '../services/cart_service.dart';
import 'cart_screen.dart';

class MenuScreen extends StatefulWidget {
  final Branch selectedBranch;
  final CartService cartService;

  final VoidCallback? onOpenHome;
  final VoidCallback? onOpenCart;
  final VoidCallback? onOpenProfile;

  final bool showBottomNavigation;

  const MenuScreen({
    super.key,
    required this.selectedBranch,
    required this.cartService,
    this.onOpenHome,
    this.onOpenCart,
    this.onOpenProfile,
    this.showBottomNavigation = true,
  });

  @override
  State<MenuScreen> createState() => _MenuScreenState();
}

class _MenuScreenState extends State<MenuScreen> {
  final ApiService _apiService = ApiService();
  final FavoriteService _favoriteService = FavoriteService();
  final TextEditingController _searchController = TextEditingController();

  late Future<List<BranchProduct>> _productsFuture;

  final Set<int> _favoriteProductIds = {};

  bool _favoritesLoaded = false;

  static const Color backgroundColor = Color(0xFFFCF5E9);
  static const Color pinkColor = Color(0xFFECCAB9);
  static const Color beigeColor = Color(0xFFE3CDB7);
  static const Color brownColor = Color(0xFF5B3828);
  static const Color caramelColor = Color(0xFFCDA074);

  String? _selectedMainCategory = 'Favoriler';
  int? _selectedCategoryId;
  String _searchQuery = '';

  static const List<String> _mainCategories = [
    'Favoriler',
    'Sıcak İçecekler',
    'Soğuk İçecekler',
    'Tatlılar',
    'Atıştırmalıklar',
  ];

  static const List<String> _popularProductNames = [
    'brownie',
    'pumpkin spice latte',
    'matcha green latte',
  ];

  static const Map<String, List<String>> _dessertProductOrder = {
    'cheesecake': [
      'orman meyveli cheesecake',
      'limonlu cheesecake',
      'fıstıklı cheesecake',
      'san sebastian',
      'san sebastian cheesecake',
    ],
    'kek & pastalar': [
      'havuçlu kek',
      'red velvet kek',
      'mozaik pasta',
      'tiramisu',
      'brownie',
      'vişneli brownie',
    ],
    'baklava': [
      'fıstıklı baklava',
      'cevizli baklava',
      'fındıklı baklava',
      'soğuk baklava',
    ],
    'waffle': [
      'çikolatalı waffle',
      'çilekli muzlu waffle',
      'orman meyveli waffle',
      'karamelli waffle',
    ],
    'sütlü tatlılar & pudingler': [
      'magnolia',
      'muhallebi',
      'çikolatalı puding',
      'muzlu puding',
      'çilekli puding',
      'kazandibi',
      'tavukgöğsü',
    ],
    'kurabiyeler': [
      'elmalı kurabiye',
      'fındıklı kurabiye',
      'brownie kurabiye',
      'beyaz çikolatalı kurabiye',
      'çikolata parçalı kurabiye',
      'kakaolu kurabiye',
      'un kurabiyesi',
    ],
  };

  static const List<String> _dessertSubcategoryOrder = [
    'cheesecake',
    'kek & pastalar',
    'baklava',
    'waffle',
    'sütlü tatlılar & pudingler',
    'kurabiyeler',
  ];

  @override
  void initState() {
    super.initState();
    _loadProducts();
    _loadFavorites();
  }

  @override
  void dispose() {
    _searchController.dispose();
    super.dispose();
  }

  void _loadProducts() {
    _productsFuture = _apiService.getBranchProducts(widget.selectedBranch.id);
  }

  Future<void> _loadFavorites() async {
    try {
      final savedFavorites = await _favoriteService.loadFavorites();

      if (!mounted) return;

      setState(() {
        _favoriteProductIds
          ..clear()
          ..addAll(savedFavorites);

        _favoritesLoaded = true;
      });
    } catch (error) {
      debugPrint('Favoriler yüklenemedi: $error');

      if (!mounted) return;

      setState(() {
        _favoritesLoaded = true;
      });

      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Favoriler yüklenemedi. Lütfen tekrar deneyin.'),
        ),
      );
    }
  }

  String _normalize(String value) {
    return value
        .toLowerCase()
        .replaceAll('ç', 'c')
        .replaceAll('ğ', 'g')
        .replaceAll('ı', 'i')
        .replaceAll('ö', 'o')
        .replaceAll('ş', 's')
        .replaceAll('ü', 'u')
        .replaceAll('â', 'a')
        .replaceAll('î', 'i')
        .replaceAll('û', 'u')
        .trim();
  }

  String _slug(String value) {
    return _normalize(value)
        .replaceAll(RegExp(r'[-\s]+'), '_')
        .replaceAll(RegExp(r'[^a-z0-9_]+'), '')
        .replaceAll(RegExp(r'_+'), '_')
        .replaceAll(RegExp(r'^_+|_+$'), '');
  }

  // --------------------------------------------------
  // ANA KATEGORİ EŞLEŞTİRMESİ
  // --------------------------------------------------

  String _getMainCategory(BranchProduct item) {
    final categoryName = _normalize(item.product.category?.name ?? '');
    final productName = _normalize(item.product.name);
    final combined = '$categoryName $productName';

    if (combined.contains('atistirmalik') ||
        productName.contains('tost') ||
        productName.contains('pogaca') ||
        productName.contains('simit') ||
        productName.contains('sandvic')) {
      return 'Atıştırmalıklar';
    }

    if (categoryName.contains('tatli') ||
        productName.contains('cheesecake') ||
        productName.contains('waffle') ||
        productName.contains('baklava') ||
        productName.contains('kurabiye') ||
        productName.contains('brownie') ||
        productName.contains('puding') ||
        productName.contains('pasta') ||
        productName.contains('magnolia') ||
        productName.contains('tiramisu') ||
        productName.contains('kazandibi') ||
        productName.contains('muhallebi') ||
        productName.contains('tavukgogsu') ||
        productName.contains('kek')) {
      return 'Tatlılar';
    }

    if (categoryName.contains('diger sicaklar') ||
        productName.contains('salep') ||
        productName.contains('sicak cikolata')) {
      return 'Sıcak İçecekler';
    }

    if (categoryName.contains('soguk') ||
        productName.contains('cold') ||
        productName.contains('iced') ||
        productName.contains('milkshake') ||
        productName.contains('limonata') ||
        productName.contains('meyve suyu') ||
        productName.contains('meyvesuyu') ||
        productName.contains('gazoz') ||
        productName.contains('soda') ||
        productName.contains('kola') ||
        productName.contains('hibiscus') ||
        productName.contains('frappuccino') ||
        productName.contains('icetea') ||
        productName.contains('ice tea') ||
        productName.contains('strawberry matcha') ||
        productName.contains('cilekli matcha')) {
      return 'Soğuk İçecekler';
    }

    return 'Sıcak İçecekler';
  }

  // --------------------------------------------------
  // ALT KATEGORİLER
  // --------------------------------------------------

  String _getSubcategoryDisplayName(String name) {
    final parts = name.split(RegExp(r'[/|]'));
    final displayName = parts.last.trim();

    return displayName.isEmpty ? name : displayName;
  }

  int _getDessertSubcategoryRank(Category category) {
    final name = _normalize(_getSubcategoryDisplayName(category.name));

    for (int i = 0; i < _dessertSubcategoryOrder.length; i++) {
      if (name == _dessertSubcategoryOrder[i]) {
        return i;
      }
    }

    return 999;
  }

  List<Category> _getSubcategories(
    List<BranchProduct> products,
    String mainCategory,
  ) {
    if (mainCategory == 'Atıştırmalıklar') {
      return [];
    }

    final Map<int, Category> categories = {};

    for (final item in products) {
      if (!item.product.isActive) continue;

      if (_getMainCategory(item) != mainCategory) {
        continue;
      }

      final category = item.product.category;

      if (category == null) continue;

      final normalizedCategoryName = _normalize(category.name);

      if (normalizedCategoryName.contains('diger sicaklar') &&
          mainCategory != 'Sıcak İçecekler') {
        continue;
      }

      categories[category.id] = category;
    }

    final result = categories.values.toList();

    if (mainCategory == 'Tatlılar') {
      result.sort((a, b) {
        final rankA = _getDessertSubcategoryRank(a);
        final rankB = _getDessertSubcategoryRank(b);

        if (rankA != rankB) {
          return rankA.compareTo(rankB);
        }

        return a.displayOrder.compareTo(b.displayOrder);
      });
    } else {
      result.sort((a, b) => a.displayOrder.compareTo(b.displayOrder));
    }

    return result;
  }

  // --------------------------------------------------
  // ÜRÜN SIRALAMASI
  // --------------------------------------------------

  int _getDessertProductRank(BranchProduct item) {
    final categoryName = _normalize(
      _getSubcategoryDisplayName(item.product.category?.name ?? ''),
    );

    final productName = _normalize(item.product.name);
    final order = _dessertProductOrder[categoryName];

    if (order == null) return 999;

    final index = order.indexOf(productName);

    return index == -1 ? 999 : index;
  }

  List<BranchProduct> _sortProductsByMenuOrder(List<BranchProduct> products) {
    final result = List<BranchProduct>.from(products);

    result.sort((a, b) {
      final categoryA = a.product.category;
      final categoryB = b.product.category;

      final categoryOrderA = categoryA?.displayOrder ?? 999;
      final categoryOrderB = categoryB?.displayOrder ?? 999;

      // Alt kategorilerin sırası değişmez.
      final categoryComparison = categoryOrderA.compareTo(categoryOrderB);

      if (categoryComparison != 0) {
        return categoryComparison;
      }

      // Tatlılarda tanımlı ürün sırasını kendi içinde tersine çevir.
      if (_getMainCategory(a) == 'Tatlılar' &&
          _getMainCategory(b) == 'Tatlılar') {
        final rankA = _getDessertProductRank(a);
        final rankB = _getDessertProductRank(b);

        // Sırası tanımlı ürünler, sırası tanımlı olmayanlardan önce gelir.
        if (rankA == 999 && rankB != 999) return 1;
        if (rankB == 999 && rankA != 999) return -1;

        if (rankA != rankB) {
          return rankB.compareTo(rankA);
        }
      }

      // Aynı alt kategorideki diğer ürünleri ters sırada göster.
      return b.productId.compareTo(a.productId);
    });

    return result;
  }

  List<BranchProduct> _getActiveProducts(List<BranchProduct> products) {
    return products.where((item) => item.product.isActive).toList();
  }

  List<BranchProduct> _filterBySearch(List<BranchProduct> products) {
    if (_searchQuery.trim().isEmpty) {
      return products;
    }

    final query = _normalize(_searchQuery);

    return products.where((item) {
      final name = _normalize(item.product.name);
      final description = _normalize(item.product.description ?? '');

      return name.contains(query) || description.contains(query);
    }).toList();
  }

  List<BranchProduct> _getFilteredProducts(List<BranchProduct> products) {
    var result = _getActiveProducts(products);

    result = _filterBySearch(result);

    if (_selectedMainCategory == 'Favoriler') {
      result = result
          .where((item) => _favoriteProductIds.contains(item.productId))
          .toList();
    } else if (_selectedMainCategory != null) {
      result = result
          .where((item) => _getMainCategory(item) == _selectedMainCategory)
          .toList();

      if (_selectedCategoryId != null) {
        result = result
            .where((item) => item.product.category?.id == _selectedCategoryId)
            .toList();
      }
    }

    return _sortProductsByMenuOrder(result);
  }

  void _selectMainCategory(String category) {
    setState(() {
      _selectedMainCategory = category;
      _selectedCategoryId = null;
    });
  }

  // --------------------------------------------------
  // FAVORİLER
  // --------------------------------------------------

  Future<void> _toggleFavorite(BranchProduct item) async {
    if (!_favoritesLoaded) return;

    final wasFavorite = _favoriteProductIds.contains(item.productId);

    setState(() {
      if (wasFavorite) {
        _favoriteProductIds.remove(item.productId);
      } else {
        _favoriteProductIds.add(item.productId);
      }
    });

    try {
      await _favoriteService.saveFavorites(Set<int>.from(_favoriteProductIds));
    } catch (error) {
      debugPrint('Favori kaydedilemedi: $error');

      if (!mounted) return;

      setState(() {
        if (wasFavorite) {
          _favoriteProductIds.add(item.productId);
        } else {
          _favoriteProductIds.remove(item.productId);
        }
      });

      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Favori değişikliği kaydedilemedi.')),
      );
    }
  }

  // --------------------------------------------------
  // POPÜLER ÜRÜNLER
  // --------------------------------------------------

  List<BranchProduct> _getPopularProducts(List<BranchProduct> products) {
    final activeProducts = products.where((item) => item.product.isActive);

    final result = <BranchProduct>[];

    for (final popularName in _popularProductNames) {
      final match = activeProducts.where(
        (item) => _normalize(item.product.name) == popularName,
      );

      if (match.isNotEmpty) {
        result.add(match.first);
      }
    }

    return result;
  }

  // --------------------------------------------------
  // ÜRÜN GÖRSELLERİ
  // --------------------------------------------------

  String _getProductImagePath(BranchProduct item) {
    final name = _slug(item.product.name);

    const exceptions = <String, String>{
      'san_sebastian': 'sansebastian',
      'san_sebastian_cheesecake': 'sansebastian',
      'sansebastian_cheesecake': 'sansebastian',
      'cilekli_muzlu_waffle': 'cilekli_muzlu_waffle',
      'sicak_cikolata': 'sicak_cikolata',
      'red_velvet_kek': 'redvelvet_kek',
      'limonlu_ice_tea': 'limonlu_icetea',
      'mangolu_ice_tea': 'mangolu_icetea',
      'seftalili_ice_tea': 'seftalili_icetea',
      'karisik_meyve_suyu': 'karisik_meyvesuyu',
      'tavuk_gogsu': 'tavukgogsu',
    };

    final fileName = exceptions[name] ?? name;

    final folder = switch (_getMainCategory(item)) {
      'Atıştırmalıklar' => 'atistirmaliklar',
      'Tatlılar' => 'tatlilar',
      'Soğuk İçecekler' => 'soguk-icecekler',
      _ => 'sicak-icecekler',
    };

    const jpgFiles = {
      'karisik_tost',
      'kasarli_tost',
      'sade_pogaca',
      'sucuklu_tost',
      'maden_suyu',
    };

    final extension = jpgFiles.contains(fileName) ? 'jpg' : 'jpeg';

    return 'assets/products/$folder/$fileName.$extension';
  }

  Widget _buildProductImage(BranchProduct item) {
    return Container(
      width: double.infinity,
      height: double.infinity,
      color: const Color(0xFFF8F1E8),
      alignment: Alignment.center,
      child: Image.asset(
        _getProductImagePath(item),
        fit: BoxFit.cover,
        width: double.infinity,
        height: double.infinity,
        errorBuilder: (context, error, stackTrace) {
          debugPrint('Ürün görseli yüklenemedi: ${_getProductImagePath(item)}');

          return Container(
            color: const Color(0xFFF1E5D8),
            alignment: Alignment.center,
            child: Icon(
              Icons.local_cafe_outlined,
              size: 42,
              color: brownColor.withValues(alpha: 0.55),
            ),
          );
        },
      ),
    );
  }

  // --------------------------------------------------
  // ALERJEN BİLGİSİ
  // --------------------------------------------------

  Widget _buildAllergenInfo(BranchProduct item) {
    final allergens = item.product.allergens?.trim();

    if (allergens == null || allergens.isEmpty) {
      return const SizedBox.shrink();
    }

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      mainAxisSize: MainAxisSize.min,
      children: [
        Row(
          children: [
            const Icon(
              Icons.warning_amber_rounded,
              color: Color(0xFF9A5B21),
              size: 15,
            ),
            const SizedBox(width: 4),
            Text(
              'Alerjen uyarısı',
              style: TextStyle(
                color: brownColor,
                fontSize: 10,
                fontWeight: FontWeight.bold,
              ),
            ),
          ],
        ),
        const SizedBox(height: 2),
        Text(
          allergens,
          maxLines: 2,
          overflow: TextOverflow.ellipsis,
          textAlign: TextAlign.left,
          style: TextStyle(
            color: brownColor.withValues(alpha: 0.82),
            fontSize: 10,
            height: 1.15,
          ),
        ),
      ],
    );
  }

  // --------------------------------------------------
  // ÜRÜN ÖZELLEŞTİRME
  // --------------------------------------------------

  Future<void> _openProductSheet(BranchProduct product) async {
    if (!product.isInStock) return;

    await showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      useSafeArea: true,
      backgroundColor: Colors.white,
      barrierColor: Colors.black54,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
      ),
      builder: (context) {
        return ProductCustomizationSheet(
          product: product,
          branchId: widget.selectedBranch.id,
          apiService: _apiService,
          cartService: widget.cartService,
        );
      },
    );
  }

  void _openCart() {
    if (widget.onOpenCart != null) {
      widget.onOpenCart!();
      return;
    }

    Navigator.push(
      context,
      MaterialPageRoute(
        builder: (context) => CartScreen(
          cartService: widget.cartService,
          branchId: widget.selectedBranch.id,
        ),
      ),
    );
  }

  // --------------------------------------------------
  // HEADER
  // --------------------------------------------------

  Widget _buildHeader() {
    return ClipPath(
      clipper: MenuWaveClipper(),
      child: Container(
        width: double.infinity,
        color: pinkColor,
        padding: EdgeInsets.only(
          top: MediaQuery.of(context).padding.top + 18,
          left: 20,
          right: 20,
          bottom: 36,
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              'Menü',
              style: const TextStyle(
                color: brownColor,
                fontSize: 27,
                fontWeight: FontWeight.bold,
              ),
            ),
            const SizedBox(height: 16),
            Container(
              height: 49,
              decoration: BoxDecoration(
                color: Colors.white,
                borderRadius: BorderRadius.circular(15),
              ),
              child: TextField(
                controller: _searchController,
                onChanged: (value) {
                  setState(() {
                    _searchQuery = value;
                  });
                },
                style: const TextStyle(color: brownColor, fontSize: 14),
                decoration: InputDecoration(
                  hintText: 'Ne aramıştınız?',
                  hintStyle: TextStyle(
                    color: brownColor.withValues(alpha: 0.55),
                    fontSize: 14,
                  ),
                  prefixIcon: const Icon(
                    Icons.search_rounded,
                    color: brownColor,
                  ),
                  suffixIcon: _searchQuery.isNotEmpty
                      ? IconButton(
                          onPressed: () {
                            _searchController.clear();

                            setState(() {
                              _searchQuery = '';
                            });
                          },
                          icon: const Icon(Icons.close, color: brownColor),
                        )
                      : null,
                  border: InputBorder.none,
                  contentPadding: const EdgeInsets.symmetric(vertical: 14),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }

  // --------------------------------------------------
  // ANA KATEGORİLER
  // --------------------------------------------------

  Widget _buildMainCategories() {
    return SizedBox(
      height: 64,
      child: ListView.separated(
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
        scrollDirection: Axis.horizontal,
        itemCount: _mainCategories.length,
        separatorBuilder: (context, index) {
          return const SizedBox(width: 9);
        },
        itemBuilder: (context, index) {
          final category = _mainCategories[index];
          final selected = _selectedMainCategory == category;

          return GestureDetector(
            onTap: () => _selectMainCategory(category),
            child: AnimatedContainer(
              duration: const Duration(milliseconds: 180),
              padding: const EdgeInsets.symmetric(horizontal: 19, vertical: 11),
              decoration: BoxDecoration(
                color: selected ? brownColor : beigeColor,
                borderRadius: BorderRadius.circular(13),
              ),
              alignment: Alignment.center,
              child: Text(
                category,
                style: TextStyle(
                  color: selected ? Colors.white : brownColor,
                  fontSize: 13,
                  fontWeight: FontWeight.w600,
                ),
              ),
            ),
          );
        },
      ),
    );
  }

  // --------------------------------------------------
  // ALT KATEGORİLER
  // --------------------------------------------------

  Widget _buildSubcategories(List<Category> categories) {
    if (categories.isEmpty) {
      return const SizedBox.shrink();
    }

    return SizedBox(
      height: 51,
      child: ListView.separated(
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 5),
        scrollDirection: Axis.horizontal,
        itemCount: categories.length + 1,
        separatorBuilder: (context, index) {
          return const SizedBox(width: 8);
        },
        itemBuilder: (context, index) {
          if (index == 0) {
            final selected = _selectedCategoryId == null;

            return GestureDetector(
              onTap: () {
                setState(() {
                  _selectedCategoryId = null;
                });
              },
              child: _buildSubcategoryChip('Tümü', selected),
            );
          }

          final category = categories[index - 1];
          final selected = _selectedCategoryId == category.id;

          return GestureDetector(
            onTap: () {
              setState(() {
                _selectedCategoryId = category.id;
              });
            },
            child: _buildSubcategoryChip(
              _getSubcategoryDisplayName(category.name),
              selected,
            ),
          );
        },
      ),
    );
  }

  Widget _buildSubcategoryChip(String label, bool selected) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 9),
      decoration: BoxDecoration(
        color: selected ? const Color(0xFFD59E6C) : const Color(0xFFF2E6D9),
        borderRadius: BorderRadius.circular(12),
      ),
      alignment: Alignment.center,
      child: Text(
        label,
        style: TextStyle(
          color: brownColor,
          fontSize: 12,
          fontWeight: selected ? FontWeight.bold : FontWeight.w500,
        ),
      ),
    );
  }

  // --------------------------------------------------
  // BÖLÜM BAŞLIĞI
  // --------------------------------------------------

  Widget _buildSectionTitle(String title, {String? subtitle}) {
    return Padding(
      padding: const EdgeInsets.fromLTRB(18, 17, 18, 11),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            title,
            style: const TextStyle(
              color: brownColor,
              fontSize: 18,
              fontWeight: FontWeight.bold,
            ),
          ),
          if (subtitle != null) ...[
            const SizedBox(height: 4),
            Text(
              subtitle,
              style: TextStyle(
                color: brownColor.withValues(alpha: 0.65),
                fontSize: 12,
              ),
            ),
          ],
        ],
      ),
    );
  }

  // --------------------------------------------------
  // FAVORİ BOŞ DURUMU
  // --------------------------------------------------

  Widget _buildFavoriteEmptyState() {
    return Container(
      width: double.infinity,
      margin: const EdgeInsets.symmetric(horizontal: 18),
      padding: const EdgeInsets.symmetric(vertical: 22, horizontal: 15),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(16),
      ),
      child: Column(
        children: [
          Icon(Icons.favorite_border_rounded, size: 34, color: caramelColor),
          const SizedBox(height: 9),
          const Text(
            'Henüz favorilerine ürün eklemedin.',
            textAlign: TextAlign.center,
            style: TextStyle(
              color: brownColor,
              fontSize: 13,
              fontWeight: FontWeight.w600,
            ),
          ),
          Text(
            'Beğendiğin ürünleri kalp simgesine dokunarak kaydedebilirsin.',
            textAlign: TextAlign.center,
            style: TextStyle(
              color: brownColor.withValues(alpha: 0.65),
              fontSize: 11,
            ),
          ),
        ],
      ),
    );
  }

  // --------------------------------------------------
  // ÜRÜN KARTI
  // --------------------------------------------------

  Widget _buildProductCard(BranchProduct item) {
    final product = item.product;
    final isFavorite = _favoriteProductIds.contains(item.productId);
    final hasAllergens =
        product.allergens != null && product.allergens!.trim().isNotEmpty;

    return GestureDetector(
      onTap: item.isInStock ? () => _openProductSheet(item) : null,
      child: Container(
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(17),
          boxShadow: [
            BoxShadow(
              color: brownColor.withValues(alpha: 0.07),
              blurRadius: 9,
              offset: const Offset(0, 3),
            ),
          ],
        ),
        clipBehavior: Clip.antiAlias,
        child: Column(
          children: [
            Expanded(
              child: Stack(
                fit: StackFit.expand,
                children: [
                  _buildProductImage(item),

                  Positioned(
                    top: 8,
                    right: 8,
                    child: GestureDetector(
                      onTap: _favoritesLoaded
                          ? () => _toggleFavorite(item)
                          : null,
                      child: Container(
                        width: 34,
                        height: 34,
                        decoration: BoxDecoration(
                          color: Colors.white.withValues(alpha: 0.94),
                          shape: BoxShape.circle,
                        ),
                        child: Icon(
                          isFavorite
                              ? Icons.favorite_rounded
                              : Icons.favorite_border_rounded,
                          color: isFavorite ? Colors.redAccent : brownColor,
                          size: 20,
                        ),
                      ),
                    ),
                  ),

                  if (!item.isInStock)
                    Container(
                      color: Colors.black.withValues(alpha: 0.42),
                      alignment: Alignment.center,
                      child: const Text(
                        'Tükendi',
                        style: TextStyle(
                          color: Colors.white,
                          fontWeight: FontWeight.bold,
                          fontSize: 14,
                        ),
                      ),
                    ),
                ],
              ),
            ),

            // Bütün ürünlerde aynı yükseklikte beyaz bilgi alanı.
            SizedBox(
              height: 112,
              width: double.infinity,
              child: Padding(
                padding: const EdgeInsets.fromLTRB(9, 6, 9, 7),
                child: Column(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Text(
                      product.name,
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                      textAlign: TextAlign.center,
                      style: const TextStyle(
                        color: brownColor,
                        fontSize: 14,
                        height: 1.12,
                        fontWeight: FontWeight.bold,
                      ),
                    ),

                    if (hasAllergens) _buildAllergenInfo(item),

                    Row(
                      children: [
                        Expanded(
                          child: Text(
                            '${item.price.toStringAsFixed(2)} TL',
                            textAlign: TextAlign.left,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: const TextStyle(
                              color: brownColor,
                              fontSize: 13,
                              fontWeight: FontWeight.bold,
                            ),
                          ),
                        ),
                        const SizedBox(width: 5),
                        SizedBox(
                          height: 31,
                          child: ElevatedButton(
                            onPressed: item.isInStock
                                ? () => _openProductSheet(item)
                                : null,
                            style: ElevatedButton.styleFrom(
                              backgroundColor: brownColor,
                              foregroundColor: Colors.white,
                              disabledBackgroundColor: Colors.grey.shade400,
                              disabledForegroundColor: Colors.white,
                              elevation: 0,
                              padding: const EdgeInsets.symmetric(
                                horizontal: 9,
                              ),
                              minimumSize: Size.zero,
                              tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                              shape: RoundedRectangleBorder(
                                borderRadius: BorderRadius.circular(9),
                              ),
                            ),
                            child: const Text(
                              'Sepete Ekle',
                              style: TextStyle(
                                fontSize: 10,
                                fontWeight: FontWeight.bold,
                              ),
                            ),
                          ),
                        ),
                      ],
                    ),
                  ],
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }

  // --------------------------------------------------
  // ÜRÜN GRID
  // --------------------------------------------------

  Widget _buildProductGrid(List<BranchProduct> products) {
    if (products.isEmpty) {
      return Padding(
        padding: const EdgeInsets.symmetric(vertical: 30, horizontal: 20),
        child: Center(
          child: Text(
            'Bu bölümde henüz ürün bulunmuyor.',
            textAlign: TextAlign.center,
            style: const TextStyle(color: brownColor),
          ),
        ),
      );
    }

    return GridView.builder(
      shrinkWrap: true,
      physics: const NeverScrollableScrollPhysics(),
      padding: const EdgeInsets.fromLTRB(16, 0, 16, 18),
      itemCount: products.length,
      gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
        crossAxisCount: 2,
        crossAxisSpacing: 13,
        mainAxisSpacing: 13,
        childAspectRatio: 0.76,
      ),
      itemBuilder: (context, index) {
        return _buildProductCard(products[index]);
      },
    );
  }

  // --------------------------------------------------
  // FAVORİLER + POPÜLER ÜRÜNLER
  // --------------------------------------------------

  Widget _buildHomeContent(List<BranchProduct> products) {
    var favorites = _sortProductsByMenuOrder(
      products
          .where(
            (item) =>
                item.product.isActive &&
                _favoriteProductIds.contains(item.productId),
          )
          .toList(),
    );

    var popularProducts = _getPopularProducts(products);

    favorites = _filterBySearch(favorites);
    popularProducts = _filterBySearch(popularProducts);

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        _buildSectionTitle('Senin Favorilerin'),

        if (!_favoritesLoaded)
          const Padding(
            padding: EdgeInsets.symmetric(vertical: 20),
            child: Center(child: CircularProgressIndicator(color: brownColor)),
          )
        else if (favorites.isEmpty)
          _buildFavoriteEmptyState()
        else
          _buildProductGrid(favorites),

        _buildSectionTitle(
          'En Çok Sevilen Ürünler',
          subtitle: 'CupClub menüsünden öne çıkan lezzetler',
        ),

        _buildProductGrid(popularProducts),
      ],
    );
  }

  // --------------------------------------------------
  // KATEGORİ İÇERİĞİ
  // --------------------------------------------------

  Widget _buildCategoryContent(
    List<BranchProduct> products,
    List<Category> categories,
  ) {
    if (_selectedMainCategory == 'Favoriler') {
      return _buildHomeContent(products);
    }

    final filteredProducts = _getFilteredProducts(products);

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        if (_selectedMainCategory != 'Atıştırmalıklar')
          _buildSubcategories(categories),

        _buildSectionTitle(_selectedMainCategory ?? 'Menü'),

        _buildProductGrid(filteredProducts),
      ],
    );
  }

  // --------------------------------------------------
  // ALT NAVİGASYON
  // --------------------------------------------------

  Widget _buildBottomNavigation() {
    return Container(
      color: Colors.white,
      child: SafeArea(
        top: false,
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 8),
          child: Row(
            children: [
              Expanded(
                child: _navItem(
                  index: 0,
                  icon: Icons.home_rounded,
                  label: 'Ana Sayfa',
                  onTap: () {
                    if (widget.onOpenHome != null) {
                      widget.onOpenHome!();
                    } else {
                      Navigator.pop(context);
                    }
                  },
                ),
              ),
              Expanded(
                child: _navItem(
                  index: 1,
                  icon: Icons.restaurant_menu_rounded,
                  label: 'Menü',
                  onTap: () {},
                ),
              ),
              Expanded(
                child: _navItem(
                  index: 2,
                  icon: Icons.shopping_bag_outlined,
                  label: 'Sepetim',
                  onTap: _openCart,
                ),
              ),
              Expanded(
                child: _navItem(
                  index: 3,
                  icon: Icons.person_outline_rounded,
                  label: 'Profilim',
                  onTap: () {
                    if (widget.onOpenProfile != null) {
                      widget.onOpenProfile!();
                    } else {
                      ScaffoldMessenger.of(context).showSnackBar(
                        const SnackBar(
                          content: Text('Profil ekranı açılamadı.'),
                        ),
                      );
                    }
                  },
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _navItem({
    required int index,
    required IconData icon,
    required String label,
    required VoidCallback onTap,
  }) {
    final selected = index == 1;

    return ListenableBuilder(
      listenable: widget.cartService,
      builder: (context, child) {
        final quantity = widget.cartService.totalQuantity;

        return InkWell(
          onTap: onTap,
          borderRadius: BorderRadius.circular(16),
          child: AnimatedContainer(
            duration: const Duration(milliseconds: 180),
            margin: const EdgeInsets.symmetric(horizontal: 3),
            padding: const EdgeInsets.symmetric(vertical: 9, horizontal: 3),
            decoration: BoxDecoration(
              color: selected ? beigeColor : Colors.transparent,
              borderRadius: BorderRadius.circular(15),
            ),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                Stack(
                  clipBehavior: Clip.none,
                  children: [
                    Icon(icon, color: brownColor, size: 23),
                    if (index == 2 && quantity > 0)
                      Positioned(
                        right: -9,
                        top: -6,
                        child: Container(
                          padding: const EdgeInsets.all(3),
                          constraints: const BoxConstraints(
                            minWidth: 16,
                            minHeight: 16,
                          ),
                          decoration: const BoxDecoration(
                            color: Colors.red,
                            shape: BoxShape.circle,
                          ),
                          child: Text(
                            '$quantity',
                            textAlign: TextAlign.center,
                            style: const TextStyle(
                              color: Colors.white,
                              fontSize: 9,
                              fontWeight: FontWeight.bold,
                            ),
                          ),
                        ),
                      ),
                  ],
                ),
                const SizedBox(height: 4),
                Text(
                  label,
                  style: TextStyle(
                    color: brownColor,
                    fontSize: 10,
                    fontWeight: selected ? FontWeight.bold : FontWeight.normal,
                  ),
                ),
              ],
            ),
          ),
        );
      },
    );
  }

  // --------------------------------------------------
  // BUILD
  // --------------------------------------------------

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: backgroundColor,
      body: FutureBuilder<List<BranchProduct>>(
        future: _productsFuture,
        builder: (context, snapshot) {
          if (snapshot.connectionState == ConnectionState.waiting) {
            return Column(
              children: [
                _buildHeader(),
                const Expanded(
                  child: Center(child: CircularProgressIndicator()),
                ),
              ],
            );
          }

          if (snapshot.hasError) {
            return Column(
              children: [
                _buildHeader(),
                Expanded(
                  child: Center(
                    child: Column(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        const Text(
                          'Menü yüklenemedi.',
                          style: TextStyle(color: brownColor),
                        ),
                        const SizedBox(height: 12),
                        ElevatedButton(
                          onPressed: () {
                            setState(_loadProducts);
                          },
                          child: const Text('Tekrar Dene'),
                        ),
                      ],
                    ),
                  ),
                ),
              ],
            );
          }

          final products = snapshot.data ?? [];

          if (products.isEmpty) {
            return Column(
              children: [
                _buildHeader(),
                const Expanded(
                  child: Center(
                    child: Text(
                      'Bu şubede henüz ürün bulunmuyor.',
                      style: TextStyle(color: brownColor),
                    ),
                  ),
                ),
              ],
            );
          }

          final categories =
              _selectedMainCategory != null &&
                  _selectedMainCategory != 'Favoriler'
              ? _getSubcategories(products, _selectedMainCategory!)
              : <Category>[];

          return Column(
            children: [
              _buildHeader(),
              _buildMainCategories(),
              Expanded(
                child: SingleChildScrollView(
                  child: _selectedMainCategory == 'Favoriler'
                      ? _buildHomeContent(products)
                      : _buildCategoryContent(products, categories),
                ),
              ),
            ],
          );
        },
      ),
      bottomNavigationBar: widget.showBottomNavigation
          ? _buildBottomNavigation()
          : null,
    );
  }
}

// --------------------------------------------------
// ANA SAYFAYLA AYNI DALGA DESENİ
// --------------------------------------------------

class MenuWaveClipper extends CustomClipper<Path> {
  @override
  Path getClip(Size size) {
    final width = size.width;
    final height = size.height;

    final path = Path()
      ..moveTo(0, 0)
      ..lineTo(width, 0)
      ..lineTo(width, height - 13);

    path
      ..cubicTo(
        width * 0.96,
        height - 13,
        width * 0.94,
        height - 3,
        width * 0.89,
        height - 3,
      )
      ..cubicTo(
        width * 0.84,
        height - 3,
        width * 0.82,
        height - 15,
        width * 0.77,
        height - 15,
      )
      ..cubicTo(
        width * 0.72,
        height - 15,
        width * 0.70,
        height - 4,
        width * 0.65,
        height - 4,
      )
      ..cubicTo(
        width * 0.60,
        height - 4,
        width * 0.58,
        height - 15,
        width * 0.53,
        height - 15,
      )
      ..cubicTo(
        width * 0.48,
        height - 15,
        width * 0.46,
        height - 4,
        width * 0.41,
        height - 4,
      )
      ..cubicTo(
        width * 0.36,
        height - 4,
        width * 0.34,
        height - 14,
        width * 0.29,
        height - 14,
      )
      ..cubicTo(
        width * 0.24,
        height - 14,
        width * 0.22,
        height - 3,
        width * 0.17,
        height - 3,
      )
      ..cubicTo(
        width * 0.12,
        height - 3,
        width * 0.10,
        height - 12,
        width * 0.05,
        height - 12,
      )
      ..lineTo(0, height - 12)
      ..close();

    return path;
  }

  @override
  bool shouldReclip(covariant MenuWaveClipper oldClipper) => false;
}

// --------------------------------------------------
// ÜRÜN ÖZELLEŞTİRME PENCERESİ
// --------------------------------------------------

class ProductCustomizationSheet extends StatefulWidget {
  final BranchProduct product;
  final int branchId;
  final ApiService apiService;
  final CartService cartService;

  const ProductCustomizationSheet({
    super.key,
    required this.product,
    required this.branchId,
    required this.apiService,
    required this.cartService,
  });

  @override
  State<ProductCustomizationSheet> createState() =>
      _ProductCustomizationSheetState();
}

class _ProductCustomizationSheetState extends State<ProductCustomizationSheet> {
  static const Color brownColor = Color(0xFF5B3828);

  late Future<List<ProductOptionGroup>> _optionsFuture;

  final Map<int, Set<int>> _selectedOptions = {};

  int _quantity = 1;
  bool _showSelectionError = false;

  @override
  void initState() {
    super.initState();

    _optionsFuture = widget.apiService.getProductOptions(
      widget.branchId,
      widget.product.productId,
    );
  }

  List<ProductOption> _getSelectedOptions(List<ProductOptionGroup> groups) {
    final result = <ProductOption>[];

    for (final group in groups) {
      final selectedIds = _selectedOptions[group.id] ?? <int>{};

      for (final option in group.options) {
        if (selectedIds.contains(option.id)) {
          result.add(option);
        }
      }
    }

    return result;
  }

  double _calculateTotal(List<ProductOption> options) {
    final extraPrice = options.fold<double>(
      0,
      (total, option) => total + option.additionalPrice,
    );

    return (widget.product.price + extraPrice) * _quantity;
  }

  bool _hasValidSelections(List<ProductOptionGroup> groups) {
    for (final group in groups) {
      final count = _selectedOptions[group.id]?.length ?? 0;

      if (count < group.minSelectable || count > group.maxSelectable) {
        return false;
      }
    }

    return true;
  }

  void _toggleOption(
    ProductOptionGroup group,
    ProductOption option,
    bool selected,
  ) {
    setState(() {
      final selectedIds = _selectedOptions.putIfAbsent(group.id, () => <int>{});

      if (group.maxSelectable == 1) {
        if (group.isRequired) {
          selectedIds
            ..clear()
            ..add(option.id);
        } else {
          if (selectedIds.contains(option.id)) {
            selectedIds.remove(option.id);
          } else {
            selectedIds
              ..clear()
              ..add(option.id);
          }
        }
      } else {
        if (selected) {
          if (!selectedIds.contains(option.id) &&
              selectedIds.length < group.maxSelectable) {
            selectedIds.add(option.id);
          }
        } else {
          if (!group.isRequired || selectedIds.length > group.minSelectable) {
            selectedIds.remove(option.id);
          }
        }
      }

      _showSelectionError = false;
    });
  }

  void _addToCart(List<ProductOptionGroup> groups) {
    if (!_hasValidSelections(groups)) {
      setState(() {
        _showSelectionError = true;
      });
      return;
    }

    final selectedOptions = _getSelectedOptions(groups);

    final result = widget.cartService.addItem(
      widget.product,
      selectedOptions: selectedOptions,
      quantity: _quantity,
    );

    if (result == CartAddResult.added) {
      Navigator.pop(context);
      return;
    }

    ScaffoldMessenger.of(context)
        .showSnackBar(const SnackBar(content: Text('Ürün sepete eklenemedi.')));
  }

  Widget _buildGroupTitle(ProductOptionGroup group) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: [
            Text(
              group.name,
              style: const TextStyle(
                color: brownColor,
                fontWeight: FontWeight.bold,
                fontSize: 15,
              ),
            ),
            Text(
              group.isRequired ? 'Gerekli' : 'İsteğe bağlı',
              style: TextStyle(
                color: group.isRequired
                    ? Colors.red.shade700
                    : Colors.grey.shade600,
                fontSize: 12,
                fontWeight: FontWeight.w500,
              ),
            ),
          ],
        ),
        const SizedBox(height: 4),
        Text(
          group.isRequired
              ? 'Bir seçenek belirleyin'
              : 'Dilerseniz seçim yapabilirsiniz',
          style: const TextStyle(color: Colors.black54, fontSize: 12),
        ),
      ],
    );
  }

  Widget _buildOptionGroup(ProductOptionGroup group) {
    final selectedIds = _selectedOptions[group.id] ?? <int>{};

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const Divider(color: Color(0xFFE9E2DC)),
        _buildGroupTitle(group),
        const SizedBox(height: 8),

        if (group.maxSelectable == 1 && group.isRequired)
          RadioGroup<int>(
            groupValue: selectedIds.isEmpty ? null : selectedIds.first,
            onChanged: (value) {
              if (value != null) {
                final option = group.options.firstWhere(
                  (option) => option.id == value,
                );

                _toggleOption(group, option, true);
              }
            },
            child: Column(
              children: group.options.map((option) {
                return RadioListTile<int>(
                  activeColor: brownColor,
                  contentPadding: EdgeInsets.zero,
                  title: Text(
                    '${option.name} '
                    '(+${option.additionalPrice.toStringAsFixed(2)} TL)',
                    style: const TextStyle(color: brownColor, fontSize: 13),
                  ),
                  value: option.id,
                  selected: selectedIds.contains(option.id),
                );
              }).toList(),
            ),
          )
        else
          ...group.options.map((option) {
            final isSelected = selectedIds.contains(option.id);

            return CheckboxListTile(
              activeColor: brownColor,
              checkColor: Colors.white,
              contentPadding: EdgeInsets.zero,
              title: Text(
                '${option.name} '
                '(+${option.additionalPrice.toStringAsFixed(2)} TL)',
                style: const TextStyle(color: brownColor, fontSize: 13),
              ),
              value: isSelected,
              onChanged: (value) {
                _toggleOption(group, option, value ?? false);
              },
            );
          }),
      ],
    );
  }

  Widget _buildQuantitySelector() {
    return Row(
      children: [
        IconButton(
          onPressed: _quantity > 1
              ? () {
                  setState(() {
                    _quantity--;
                  });
                }
              : null,
          icon: const Icon(Icons.remove_circle_outline, color: brownColor),
        ),
        Text(
          '$_quantity',
          style: const TextStyle(
            color: brownColor,
            fontWeight: FontWeight.bold,
            fontSize: 16,
          ),
        ),
        IconButton(
          onPressed: () {
            setState(() {
              _quantity++;
            });
          },
          icon: const Icon(Icons.add_circle_outline, color: brownColor),
        ),
      ],
    );
  }

  @override
  Widget build(BuildContext context) {
    return Material(
      color: Colors.white,
      surfaceTintColor: Colors.white,
      child: FutureBuilder<List<ProductOptionGroup>>(
        future: _optionsFuture,
        builder: (context, snapshot) {
          final groups = snapshot.data ?? [];

          final selectedOptions = _getSelectedOptions(groups);

          final total = _calculateTotal(selectedOptions);

          final hasValidSelections = _hasValidSelections(groups);

          return Padding(
            padding: EdgeInsets.only(
              left: 20,
              right: 20,
              top: 20,
              bottom: MediaQuery.of(context).viewInsets.bottom + 20,
            ),
            child: ConstrainedBox(
              constraints: BoxConstraints(
                maxHeight: MediaQuery.of(context).size.height * 0.85,
              ),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Center(
                    child: Container(
                      width: 40,
                      height: 4,
                      decoration: BoxDecoration(
                        color: Colors.grey.shade300,
                        borderRadius: BorderRadius.circular(4),
                      ),
                    ),
                  ),

                  const SizedBox(height: 20),

                  Text(
                    widget.product.product.name,
                    style: const TextStyle(
                      color: brownColor,
                      fontSize: 21,
                      fontWeight: FontWeight.bold,
                    ),
                  ),

                  const SizedBox(height: 6),

                  Text(
                    '${widget.product.price.toStringAsFixed(2)} TL',
                    style: const TextStyle(
                      color: brownColor,
                      fontWeight: FontWeight.bold,
                    ),
                  ),

                  const SizedBox(height: 16),

                  if (snapshot.connectionState == ConnectionState.waiting)
                    const Expanded(
                      child: Center(
                        child: CircularProgressIndicator(color: brownColor),
                      ),
                    )
                  else if (snapshot.hasError)
                    Expanded(
                      child: Center(
                        child: Column(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            const Text(
                              'Ürün seçenekleri yüklenemedi.',
                              style: TextStyle(color: brownColor),
                            ),
                            TextButton(
                              onPressed: () {
                                setState(() {
                                  _optionsFuture = widget.apiService
                                      .getProductOptions(
                                        widget.branchId,
                                        widget.product.productId,
                                      );
                                });
                              },
                              child: const Text(
                                'Tekrar Dene',
                                style: TextStyle(color: brownColor),
                              ),
                            ),
                          ],
                        ),
                      ),
                    )
                  else
                    Flexible(
                      child: ListView(
                        shrinkWrap: true,
                        children: groups.map(_buildOptionGroup).toList(),
                      ),
                    ),

                  const Divider(color: Color(0xFFE9E2DC)),

                  Row(
                    children: [
                      _buildQuantitySelector(),
                      const Spacer(),
                      Text(
                        '${total.toStringAsFixed(2)} TL',
                        style: const TextStyle(
                          color: brownColor,
                          fontWeight: FontWeight.bold,
                          fontSize: 18,
                        ),
                      ),
                    ],
                  ),

                  if (_showSelectionError && !hasValidSelections)
                    Padding(
                      padding: const EdgeInsets.only(bottom: 8),
                      child: Row(
                        children: [
                          const Icon(
                            Icons.error_outline,
                            color: Colors.red,
                            size: 17,
                          ),
                          const SizedBox(width: 6),
                          Expanded(
                            child: Text(
                              'Lütfen gerekli ürün seçeneklerini belirleyin.',
                              style: TextStyle(
                                color: Colors.red.shade700,
                                fontSize: 12,
                              ),
                            ),
                          ),
                        ],
                      ),
                    ),

                  const SizedBox(height: 8),

                  SizedBox(
                    width: double.infinity,
                    child: ElevatedButton(
                      style: ElevatedButton.styleFrom(
                        backgroundColor: brownColor,
                        foregroundColor: Colors.white,
                        padding: const EdgeInsets.symmetric(vertical: 14),
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(13),
                        ),
                      ),
                      onPressed:
                          snapshot.hasError ||
                              snapshot.connectionState ==
                                  ConnectionState.waiting
                          ? null
                          : () => _addToCart(groups),
                      child: const Text(
                        'Sepete Ekle',
                        style: TextStyle(fontWeight: FontWeight.bold),
                      ),
                    ),
                  ),
                ],
              ),
            ),
          );
        },
      ),
    );
  }
}
