import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:http/http.dart' as http;

import '../core/config/api_config.dart';
import '../models/branch.dart';
import '../models/branch_product.dart';
import '../services/api_service.dart';
import '../services/auth_service.dart';
import '../services/branch_storage_service.dart';
import '../services/cart_service.dart';
import 'branch_list_screen.dart';
import 'cart_screen.dart';
import 'login_screen.dart';
import 'loyalty_screen.dart';
import 'menu_screen.dart';

class HomeScreen extends StatefulWidget {
  final Branch selectedBranch;

  const HomeScreen({super.key, required this.selectedBranch});

  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen> {
  late final CartService _cartService;
  late final Future<List<BranchProduct>> _productsFuture;

  final AuthService _authService = AuthService();
  final ApiService _apiService = ApiService();

  String _userName = '';
  int _selectedTab = 0;

  static const Color backgroundColor = Color(0xFFFCF5E9);
  static const Color pinkColor = Color(0xFFECCAB9);
  static const Color branchColor = Color(0xFFE3CDB7);
  static const Color campaignColor = Color(0xFFCDA074);
  static const Color brownColor = Color(0xFF5B3828);
  static const Color whiteColor = Color(0xFFFFFFFF);

  @override
  void initState() {
    super.initState();

    _cartService = CartService();
    _cartService.setBranch(widget.selectedBranch.id);
    _productsFuture = _apiService.getBranchProducts(widget.selectedBranch.id);

    _loadUserName();
  }

  @override
  void dispose() {
    _cartService.dispose();
    super.dispose();
  }

  Future<void> _loadUserName() async {
    try {
      final token = await _authService.getToken();
      if (token == null || token.isEmpty) return;

      final url = Uri.parse('${ApiConfig.baseUrl}/api/auth/me');
      final response = await http.get(
        url,
        headers: {'Authorization': 'Bearer $token'},
      );

      if (response.statusCode != 200) return;

      final data = Map<String, dynamic>.from(jsonDecode(response.body));
      final userData = data['user'];
      if (userData is! Map) return;

      final user = Map<String, dynamic>.from(userData);
      final firstName = (user['first_name'] ?? user['firstName'] ?? '')
          .toString();
      final lastName = (user['last_name'] ?? user['lastName'] ?? '').toString();
      final fullName = '$firstName $lastName'.trim();

      if (!mounted) return;

      setState(() {
        _userName = fullName.isNotEmpty
            ? (firstName.isNotEmpty ? firstName : fullName)
            : (user['name'] ?? '').toString();
      });
    } catch (e) {
      debugPrint('Kullanıcı bilgisi alınamadı: $e');
    }
  }

  Future<void> _logout(BuildContext context) async {
    await AuthService().logout();
    await BranchStorageService().clearBranchId();

    if (!context.mounted) return;

    Navigator.pushAndRemoveUntil(
      context,
      MaterialPageRoute(builder: (_) => const LoginScreen()),
      (route) => false,
    );
  }

  // Artık yeni ekran açmıyoruz. Yalnızca seçili sekmeyi değiştiriyoruz.
  void _openHome() {
    setState(() => _selectedTab = 0);
  }

  void _openMenu() {
    setState(() => _selectedTab = 1);
  }

  void _openCart() {
    setState(() => _selectedTab = 2);
  }

  void _openProfile() {
    setState(() => _selectedTab = 3);
  }

  void _openLoyalty() {
    Navigator.push(
      context,
      MaterialPageRoute(builder: (_) => const LoyaltyScreen()),
    );
  }

  void _changeBranch() {
    Navigator.pushReplacement(
      context,
      MaterialPageRoute(builder: (_) => const BranchListScreen()),
    );
  }

  void _openNotifications() {
    showDialog<void>(
      context: context,
      builder: (dialogContext) {
        return AlertDialog(
          backgroundColor: whiteColor,
          title: const Text(
            'Bildirimler',
            style: TextStyle(color: brownColor, fontWeight: FontWeight.bold),
          ),
          content: const Text(
            'Siparişin tamamlandığında bildirimlerin burada görünecek.',
            style: TextStyle(color: brownColor),
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(dialogContext),
              child: const Text('Tamam', style: TextStyle(color: brownColor)),
            ),
          ],
        );
      },
    );
  }

  // --------------------------------------------------
  // ANA SAYFA
  // --------------------------------------------------

  Widget _buildHeader() {
    return ClipPath(
      clipper: WaveClipper(),
      child: Container(
        width: double.infinity,
        color: pinkColor,
        padding: const EdgeInsets.fromLTRB(16, 12, 16, 32),
        child: SafeArea(
          bottom: false,
          child: SizedBox(
            height: 105,
            child: Row(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                Image.asset(
                  'assets/images/cupclub_logo1.png',
                  width: 78,
                  height: 78,
                  fit: BoxFit.contain,
                  errorBuilder: (context, error, stackTrace) {
                    return const Icon(
                      Icons.local_cafe_rounded,
                      size: 65,
                      color: brownColor,
                    );
                  },
                ),
                const SizedBox(width: 12),
                const Column(
                  mainAxisAlignment: MainAxisAlignment.center,
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'CupClub',
                      style: TextStyle(
                        fontSize: 30,
                        fontWeight: FontWeight.bold,
                        color: brownColor,
                        letterSpacing: 0.4,
                      ),
                    ),
                    SizedBox(height: 3),
                    Text(
                      'kahvenin en tatlı hali',
                      style: TextStyle(
                        fontSize: 16,
                        color: brownColor,
                        letterSpacing: 0.2,
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  Widget _buildGreeting() {
    return Row(
      children: [
        Expanded(
          child: Text(
            _userName.isNotEmpty ? 'Merhaba, $_userName 👋' : 'Merhaba 👋',
            style: const TextStyle(
              fontSize: 22,
              fontWeight: FontWeight.bold,
              color: brownColor,
            ),
          ),
        ),
        IconButton(
          onPressed: _openNotifications,
          icon: const Icon(
            Icons.notifications_none_rounded,
            size: 28,
            color: brownColor,
          ),
          tooltip: 'Bildirimler',
        ),
      ],
    );
  }

  Widget _buildBranchCard() {
    return Material(
      color: branchColor,
      borderRadius: BorderRadius.circular(20),
      child: InkWell(
        onTap: _changeBranch,
        borderRadius: BorderRadius.circular(20),
        child: Padding(
          padding: const EdgeInsets.all(17),
          child: Row(
            children: [
              Container(
                width: 48,
                height: 48,
                decoration: BoxDecoration(
                  color: backgroundColor.withValues(alpha: 0.7),
                  borderRadius: BorderRadius.circular(15),
                ),
                child: const Icon(
                  Icons.storefront_rounded,
                  color: brownColor,
                  size: 27,
                ),
              ),
              const SizedBox(width: 13),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const Text(
                      'Seçili şube',
                      style: TextStyle(fontSize: 12, color: brownColor),
                    ),
                    const SizedBox(height: 5),
                    Text(
                      widget.selectedBranch.name,
                      style: const TextStyle(
                        fontSize: 16,
                        fontWeight: FontWeight.bold,
                        color: brownColor,
                      ),
                    ),
                    const SizedBox(height: 7),
                    Row(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        const Icon(
                          Icons.location_on_outlined,
                          size: 15,
                          color: brownColor,
                        ),
                        const SizedBox(width: 4),
                        Expanded(
                          child: Text(
                            widget.selectedBranch.address,
                            style: const TextStyle(
                              fontSize: 11,
                              color: brownColor,
                            ),
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 4),
                    Row(
                      children: [
                        const Icon(
                          Icons.access_time_rounded,
                          size: 15,
                          color: brownColor,
                        ),
                        const SizedBox(width: 4),
                        Expanded(
                          child: Text(
                            widget.selectedBranch.workingHours,
                            style: const TextStyle(
                              fontSize: 11,
                              color: brownColor,
                            ),
                          ),
                        ),
                      ],
                    ),
                  ],
                ),
              ),
              const SizedBox(width: 5),
              const Icon(
                Icons.arrow_forward_ios_rounded,
                color: brownColor,
                size: 20,
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _sectionTitle(String title) {
    return Text(
      title,
      style: const TextStyle(
        fontSize: 19,
        fontWeight: FontWeight.bold,
        color: brownColor,
      ),
    );
  }

  Widget _buildCampaignCard() {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: whiteColor,
        borderRadius: BorderRadius.circular(20),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Text(
            'Sana özel fırsatlar!',
            style: TextStyle(
              fontSize: 18,
              fontWeight: FontWeight.bold,
              color: brownColor,
            ),
          ),
          const SizedBox(height: 13),
          Container(
            width: double.infinity,
            padding: const EdgeInsets.all(18),
            decoration: BoxDecoration(
              color: campaignColor,
              borderRadius: BorderRadius.circular(16),
            ),
            child: const Row(
              children: [
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        'CupClub fırsatları',
                        style: TextStyle(
                          fontSize: 17,
                          fontWeight: FontWeight.bold,
                          color: whiteColor,
                        ),
                      ),
                      SizedBox(height: 7),
                      Text(
                        'Sana özel kampanyaları keşfet ve '
                        'favori lezzetlerinin tadını çıkar.',
                        style: TextStyle(
                          fontSize: 12,
                          color: whiteColor,
                          height: 1.4,
                        ),
                      ),
                    ],
                  ),
                ),
                SizedBox(width: 10),
                Icon(Icons.local_offer_rounded, size: 55, color: whiteColor),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _imagePlaceholder() {
    return Container(
      color: backgroundColor,
      alignment: Alignment.center,
      child: const Icon(Icons.local_cafe_rounded, size: 40, color: brownColor),
    );
  }

  Widget _buildProductImage(String? imageUrl) {
    if (imageUrl == null || imageUrl.trim().isEmpty) {
      return _imagePlaceholder();
    }

    final path = imageUrl.trim();

    if (path.startsWith('assets/')) {
      return Image.asset(
        path,
        width: double.infinity,
        height: double.infinity,
        fit: BoxFit.cover,
        errorBuilder: (context, error, stackTrace) => _imagePlaceholder(),
      );
    }

    final uri = Uri.tryParse(path);
    final imageAddress = uri != null && uri.hasScheme
        ? path
        : '${ApiConfig.baseUrl}/${path.replaceFirst(RegExp(r'^/+'), '')}';

    return Image.network(
      imageAddress,
      width: double.infinity,
      height: double.infinity,
      fit: BoxFit.cover,
      errorBuilder: (context, error, stackTrace) => _imagePlaceholder(),
    );
  }

  Widget _buildPopularProducts() {
    return FutureBuilder<List<BranchProduct>>(
      future: _productsFuture,
      builder: (context, snapshot) {
        if (snapshot.connectionState == ConnectionState.waiting) {
          return const SizedBox(
            height: 180,
            child: Center(child: CircularProgressIndicator(color: brownColor)),
          );
        }

        if (snapshot.hasError) {
          return Container(
            width: double.infinity,
            padding: const EdgeInsets.all(18),
            decoration: BoxDecoration(
              color: whiteColor,
              borderRadius: BorderRadius.circular(18),
            ),
            child: const Text(
              'Ürünler şu anda yüklenemiyor.',
              style: TextStyle(color: brownColor),
            ),
          );
        }

        final products = (snapshot.data ?? [])
            .where((item) => item.product.isActive && item.isInStock)
            .take(6)
            .toList();

        if (products.isEmpty) {
          return Container(
            width: double.infinity,
            padding: const EdgeInsets.all(18),
            decoration: BoxDecoration(
              color: whiteColor,
              borderRadius: BorderRadius.circular(18),
            ),
            child: const Text(
              'Şu anda gösterilecek popüler ürün bulunmuyor.',
              style: TextStyle(color: brownColor),
            ),
          );
        }

        return Container(
          width: double.infinity,
          padding: const EdgeInsets.all(12),
          decoration: BoxDecoration(
            color: whiteColor,
            borderRadius: BorderRadius.circular(20),
          ),
          child: SizedBox(
            height: 175,
            child: ListView.separated(
              scrollDirection: Axis.horizontal,
              itemCount: products.length,
              separatorBuilder: (_, _) => const SizedBox(width: 12),
              itemBuilder: (context, index) {
                final item = products[index];
                final product = item.product;

                return GestureDetector(
                  onTap: _openMenu,
                  child: SizedBox(
                    width: 135,
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Expanded(
                          child: ClipRRect(
                            borderRadius: BorderRadius.circular(14),
                            child: SizedBox(
                              width: double.infinity,
                              child: _buildProductImage(product.imageUrl),
                            ),
                          ),
                        ),
                        const SizedBox(height: 7),
                        Text(
                          product.name,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: const TextStyle(
                            fontSize: 12,
                            fontWeight: FontWeight.bold,
                            color: brownColor,
                          ),
                        ),
                        const SizedBox(height: 3),
                        Text(
                          '${item.price.toStringAsFixed(2)} TL',
                          style: const TextStyle(
                            fontSize: 11,
                            color: brownColor,
                          ),
                        ),
                      ],
                    ),
                  ),
                );
              },
            ),
          ),
        );
      },
    );
  }

  Widget _buildHomeContent() {
    return Column(
      children: [
        _buildHeader(),
        Expanded(
          child: SingleChildScrollView(
            padding: const EdgeInsets.fromLTRB(20, 8, 20, 25),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                _buildGreeting(),
                const SizedBox(height: 10),
                _buildBranchCard(),
                const SizedBox(height: 22),
                _buildCampaignCard(),
                const SizedBox(height: 22),
                _sectionTitle('Popüler Ürünler'),
                const SizedBox(height: 10),
                _buildPopularProducts(),
              ],
            ),
          ),
        ),
      ],
    );
  }

  // --------------------------------------------------
  // ORTAK SEKME İÇERİKLERİ
  // --------------------------------------------------

  Widget _buildSelectedPage() {
    switch (_selectedTab) {
      case 1:
        return MenuScreen(
          key: const ValueKey('menu-tab'),
          selectedBranch: widget.selectedBranch,
          cartService: _cartService,
          showBottomNavigation: false,
          onOpenHome: _openHome,
          onOpenCart: _openCart,
          onOpenProfile: _openProfile,
        );

      case 2:
        return CartScreen(
          key: const ValueKey('cart-tab'),
          cartService: _cartService,
          branchId: widget.selectedBranch.id,
        );

      case 3:
        return ProfileScreen(
          key: const ValueKey('profile-tab'),
          userName: _userName,
          onOpenLoyalty: _openLoyalty,
          onLogout: () => _logout(context),
        );

      case 0:
      default:
        return _buildHomeContent();
    }
  }

  // --------------------------------------------------
  // TEK ALT NAVİGASYON
  // --------------------------------------------------

  Widget _buildBottomNavigation() {
    return Container(
      color: whiteColor,
      child: SafeArea(
        top: false,
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 8),
          child: Row(
            children: [
              Expanded(
                child: _navItem(Icons.home_rounded, 'Ana Sayfa', 0, _openHome),
              ),
              Expanded(
                child: _navItem(
                  Icons.restaurant_menu_rounded,
                  'Menü',
                  1,
                  _openMenu,
                ),
              ),
              Expanded(
                child: _navItem(
                  Icons.shopping_bag_outlined,
                  'Sepetim',
                  2,
                  _openCart,
                  showCartBadge: true,
                ),
              ),
              Expanded(
                child: _navItem(
                  Icons.person_outline_rounded,
                  'Profilim',
                  3,
                  _openProfile,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _navItem(
    IconData icon,
    String label,
    int index,
    VoidCallback onTap, {
    bool showCartBadge = false,
  }) {
    final selected = _selectedTab == index;

    Widget iconWidget = Icon(icon, color: brownColor, size: 23);

    if (showCartBadge) {
      iconWidget = ListenableBuilder(
        listenable: _cartService,
        builder: (context, child) {
          return Badge(
            isLabelVisible: _cartService.totalQuantity > 0,
            label: Text('${_cartService.totalQuantity}'),
            child: child,
          );
        },
        child: iconWidget,
      );
    }

    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(16),
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 180),
        margin: const EdgeInsets.symmetric(horizontal: 3),
        padding: const EdgeInsets.symmetric(vertical: 9, horizontal: 3),
        decoration: BoxDecoration(
          color: selected ? branchColor : Colors.transparent,
          borderRadius: BorderRadius.circular(15),
        ),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            iconWidget,
            const SizedBox(height: 4),
            Text(
              label,
              maxLines: 1,
              style: TextStyle(
                fontSize: 10,
                fontWeight: selected ? FontWeight.bold : FontWeight.normal,
                color: brownColor,
              ),
            ),
          ],
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: backgroundColor,
      body: _buildSelectedPage(),
      bottomNavigationBar: _buildBottomNavigation(),
    );
  }
}

// Pembe alanın alt kenarı.
class WaveClipper extends CustomClipper<Path> {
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
  bool shouldReclip(covariant WaveClipper oldClipper) => false;
}

// Profil ekranı.
class ProfileScreen extends StatelessWidget {
  final String userName;
  final VoidCallback onOpenLoyalty;
  final VoidCallback onLogout;

  const ProfileScreen({
    super.key,
    required this.userName,
    required this.onOpenLoyalty,
    required this.onLogout,
  });

  static const Color backgroundColor = Color(0xFFFCF5E9);
  static const Color branchColor = Color(0xFFE3CDB7);
  static const Color brownColor = Color(0xFF5B3828);

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: backgroundColor,
      appBar: AppBar(
        backgroundColor: backgroundColor,
        foregroundColor: brownColor,
        elevation: 0,
        title: const Text(
          'Profilim',
          style: TextStyle(color: brownColor, fontWeight: FontWeight.bold),
        ),
      ),
      body: ListView(
        padding: const EdgeInsets.all(20),
        children: [
          Container(
            padding: const EdgeInsets.all(20),
            decoration: BoxDecoration(
              color: branchColor,
              borderRadius: BorderRadius.circular(20),
            ),
            child: Row(
              children: [
                const CircleAvatar(
                  radius: 28,
                  backgroundColor: backgroundColor,
                  child: Icon(
                    Icons.person_rounded,
                    color: brownColor,
                    size: 30,
                  ),
                ),
                const SizedBox(width: 14),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const Text(
                        'Hoş geldin',
                        style: TextStyle(color: brownColor, fontSize: 13),
                      ),
                      const SizedBox(height: 4),
                      Text(
                        userName.isNotEmpty ? userName : 'CupClub üyesi',
                        style: const TextStyle(
                          color: brownColor,
                          fontSize: 19,
                          fontWeight: FontWeight.bold,
                        ),
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 25),
          const Text(
            'Hesabım',
            style: TextStyle(
              color: brownColor,
              fontSize: 18,
              fontWeight: FontWeight.bold,
            ),
          ),
          const SizedBox(height: 12),
          Container(
            decoration: BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.circular(18),
            ),
            child: ListTile(
              leading: const Icon(
                Icons.card_giftcard_rounded,
                color: brownColor,
              ),
              title: const Text(
                'Sadakat ve Ödüllerim',
                style: TextStyle(
                  color: brownColor,
                  fontWeight: FontWeight.w600,
                ),
              ),
              subtitle: const Text('Puanlarını ve ödüllerini görüntüle'),
              trailing: const Icon(
                Icons.arrow_forward_ios_rounded,
                size: 17,
                color: brownColor,
              ),
              onTap: onOpenLoyalty,
            ),
          ),
          const SizedBox(height: 14),
          Container(
            decoration: BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.circular(18),
            ),
            child: ListTile(
              leading: const Icon(Icons.logout_rounded, color: brownColor),
              title: const Text(
                'Çıkış Yap',
                style: TextStyle(
                  color: brownColor,
                  fontWeight: FontWeight.w600,
                ),
              ),
              onTap: onLogout,
            ),
          ),
        ],
      ),
    );
  }
}
